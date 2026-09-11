import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type ExamAttempt, type ExamItem } from '@prisma/client';
import {
  type CardState,
  type Question,
  type CheckedAnswer,
  profileInput,
  sessionInput,
  sessionPatch,
  attemptInput,
  examAnswerInput,
} from '@ein/contracts';
import { z } from 'zod';
import { Database } from './database.js';
import { berlinDay, publicQuestion, scoreExam, selectExam, shuffle } from './domain.js';

type Tx = Prisma.TransactionClient;
@Injectable()
export class AppService {
  constructor(@Inject(Database) private db: Database) {}
  private async locked<T>(userId: string, fn: (tx: Tx) => Promise<T>) {
    return this.db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))`;
        return fn(tx);
      },
      { timeout: 15000 },
    );
  }
  async profile(userId: string) {
    return this.db.userProfile.upsert({
      where: { id: userId },
      create: { id: userId },
      update: {},
    });
  }
  async updateProfile(userId: string, input: z.infer<typeof profileInput>) {
    return this.locked(userId, (tx) =>
      tx.userProfile.upsert({
        where: { id: userId },
        create: { id: userId, ...input },
        update: input,
      }),
    );
  }
  private async state(tx: Tx, userId: string) {
    const p = await tx.userProfile.findUnique({ where: { id: userId } });
    if (!p?.state) throw new ForbiddenException('Choose your Bundesland in Settings first.');
    return p.state;
  }
  private async questions(tx: Tx, userId: string, state: string, filter = 'all', scope = 'all') {
    const qs = await tx.question.findMany({
      where: { OR: [{ scope: 'federal' }, { state }], ...(scope !== 'all' ? { scope } : {}) },
      include: {
        translations: true,
        stars: { where: { userId } },
        progress: { where: { userId } },
      },
      orderBy: [{ scope: 'asc' }, { number: 'asc' }],
    });
    return qs.filter((q) =>
      filter === 'unanswered'
        ? !q.progress.length
        : filter === 'incorrect'
          ? q.progress[0]?.lastCorrect === false
          : filter === 'starred'
            ? q.stars.length > 0
            : true,
    );
  }
  async listQuestions(userId: string, input: z.infer<typeof sessionInput>) {
    const state = await this.state(this.db, userId);
    return (await this.questions(this.db, userId, state, input.filter, input.scope)).map((q) => ({
      ...publicQuestion(q),
      starred: q.stars.length > 0,
    }));
  }
  async star(userId: string, questionId: string, on: boolean) {
    const state = await this.state(this.db, userId);
    const q = await this.db.question.findFirst({
      where: { id: questionId, OR: [{ scope: 'federal' }, { state }] },
    });
    if (!q) throw new NotFoundException();
    if (on)
      await this.db.starredQuestion.upsert({
        where: { userId_questionId: { userId, questionId } },
        create: { userId, questionId },
        update: {},
      });
    else await this.db.starredQuestion.deleteMany({ where: { userId, questionId } });
    return { starred: on };
  }
  async newSession(userId: string, input: z.infer<typeof sessionInput>) {
    const id = await this.locked(userId, async (tx) => {
      const state = await this.state(tx, userId);
      const qs = await this.questions(tx, userId, state, input.filter, input.scope);
      if (!qs.length) throw new BadRequestException('No questions match this filter yet.');
      const session = await tx.learningSession.create({
        data: {
          userId,
          state,
          filter: input.filter,
          scope: input.scope,
          questionIds: (input.shuffle ? shuffle(qs) : qs).map((q) => q.id),
        },
      });
      return session.id;
    });
    return this.getSession(userId, id);
  }
  async getSession(userId: string, id?: string) {
    const state = await this.state(this.db, userId);
    const s = await this.db.learningSession.findFirst({
      where: { userId, state, ...(id ? { id } : {}) },
      orderBy: { updatedAt: 'desc' },
    });
    if (!s) return null;
    const qs = await this.db.question.findMany({
      where: { id: { in: s.questionIds } },
      include: { translations: true, stars: { where: { userId } } },
    });
    const byId = new Map(
      qs.map((q) => [q.id, { ...publicQuestion(q), starred: q.stars.length > 0 }]),
    );
    return {
      id: s.id,
      state: s.state,
      filter: s.filter,
      scope: s.scope,
      position: s.position,
      revision: s.revision,
      cards: s.cards,
      questions: s.questionIds.map((id) => byId.get(id)),
    };
  }
  async patchSession(userId: string, id: string, input: z.infer<typeof sessionPatch>) {
    await this.locked(userId, async (tx) => {
      const state = await this.state(tx, userId);
      const s = await tx.learningSession.findFirst({ where: { id, userId, state } });
      if (!s) throw new NotFoundException();
      if (input.revision !== s.revision)
        throw new ConflictException('This session changed on another device. Reload to continue.');
      if (input.position >= s.questionIds.length)
        throw new BadRequestException('Invalid position.');
      const cards = s.cards as Record<string, CardState>;
      if (input.questionId) {
        if (!s.questionIds.includes(input.questionId))
          throw new BadRequestException('Question is not in this session.');
        if (input.retry) cards[input.questionId] = { selected: null };
        else if (!cards[input.questionId]?.result)
          cards[input.questionId] = { selected: input.selected ?? null };
      }
      await tx.learningSession.update({
        where: { id },
        data: {
          position: input.position,
          cards: cards as Prisma.InputJsonValue,
          revision: { increment: 1 },
        },
      });
    });
    return this.getSession(userId, id);
  }
  async check(userId: string, input: z.infer<typeof attemptInput>): Promise<CheckedAnswer> {
    return this.locked(userId, async (tx) => {
      const s = await tx.learningSession.findFirst({
        where: { id: input.sessionId, userId, state: await this.state(tx, userId) },
      });
      if (!s || !s.questionIds.includes(input.questionId)) throw new NotFoundException();
      const q = await tx.question.findUniqueOrThrow({ where: { id: input.questionId } });
      const previous = await tx.learningAttempt.findUnique({ where: { id: input.submissionId } });
      if (previous) {
        if (
          previous.userId !== userId ||
          previous.questionId !== q.id ||
          previous.sessionId !== s.id ||
          previous.selected !== input.selected
        )
          throw new ConflictException('Submission identifier was already used.');
        return {
          selected: previous.selected,
          correct: previous.correct,
          correctIndex: q.correctIndex,
        };
      }
      const cards = s.cards as Record<string, CardState>;
      if (cards[q.id]?.result) return cards[q.id].result!;
      const result = {
        selected: input.selected,
        correct: input.selected === q.correctIndex,
        correctIndex: q.correctIndex,
      };
      await tx.learningAttempt.create({
        data: {
          id: input.submissionId,
          userId,
          sessionId: s.id,
          questionId: q.id,
          selected: input.selected,
          correct: result.correct,
        },
      });
      await tx.questionProgress.upsert({
        where: { userId_questionId: { userId, questionId: q.id } },
        create: {
          userId,
          questionId: q.id,
          attempts: 1,
          correct: result.correct ? 1 : 0,
          lastCorrect: result.correct,
        },
        update: {
          attempts: { increment: 1 },
          correct: { increment: result.correct ? 1 : 0 },
          lastCorrect: result.correct,
        },
      });
      cards[q.id] = { selected: input.selected, result };
      await tx.learningSession.update({
        where: { id: s.id },
        data: { cards: cards as Prisma.InputJsonValue, revision: { increment: 1 } },
      });
      return result;
    });
  }
  private summary(e: ExamAttempt) {
    return {
      id: e.id,
      state: e.state,
      startedAt: e.startedAt.toISOString(),
      deadline: e.deadline.toISOString(),
      finishedAt: e.finishedAt?.toISOString() ?? null,
      score: e.score,
      passed: e.passed,
    };
  }
  private async finish(tx: Tx, e: ExamAttempt & { items: ExamItem[] }, now: Date) {
    if (e.finishedAt) return e;
    const result = scoreExam(e.items);
    return tx.examAttempt.update({
      where: { id: e.id },
      data: { ...result, finishedAt: now > e.deadline ? e.deadline : now },
      include: { items: { orderBy: { position: 'asc' } } },
    });
  }
  async newExam(userId: string) {
    const id = await this.locked(userId, async (tx) => {
      const state = await this.state(tx, userId);
      const active = await tx.examAttempt.findFirst({
        where: { userId, finishedAt: null },
        include: { items: true },
      });
      if (active && active.deadline > new Date()) return active.id;
      if (active) await this.finish(tx, active, new Date());
      const qs = selectExam(
        await tx.question.findMany({
          where: { OR: [{ scope: 'federal' }, { state }] },
          include: { translations: true },
        }),
        state,
      );
      const now = new Date();
      const e = await tx.examAttempt.create({
        data: {
          userId,
          state,
          startedAt: now,
          deadline: new Date(now.getTime() + 3600000),
          items: {
            create: qs.map((q, position) => ({
              questionId: q.id,
              position,
              snapshot: publicQuestion(q) as unknown as Prisma.InputJsonValue,
              correctIndex: q.correctIndex,
            })),
          },
        },
      });
      return e.id;
    });
    return this.exam(userId, id);
  }
  async exam(userId: string, id: string, submit = false, results = false) {
    return this.locked(userId, async (tx) => {
      let e = await tx.examAttempt.findFirst({
        where: { id, userId },
        include: { items: { orderBy: { position: 'asc' } } },
      });
      if (!e) throw new NotFoundException();
      const now = new Date();
      if (submit || e.deadline <= now) e = await this.finish(tx, e, now);
      if (results && !e.finishedAt)
        throw new ConflictException('Results are available after submission.');
      return {
        ...this.summary(e),
        serverNow: now.toISOString(),
        questions: e.items.map((i) => {
          const q = i.snapshot as unknown as Question;
          return {
            ...q,
            translation: e.finishedAt ? q.translation : null,
            selected: i.selected,
            revision: i.revision,
            ...(e.finishedAt ? { correctIndex: i.correctIndex } : {}),
          };
        }),
      };
    });
  }
  async answer(
    userId: string,
    id: string,
    questionId: string,
    input: z.infer<typeof examAnswerInput>,
  ) {
    const saved = await this.locked(userId, async (tx) => {
      const e = await tx.examAttempt.findFirst({ where: { id, userId }, include: { items: true } });
      if (!e) throw new NotFoundException();
      if (e.finishedAt) return null;
      if (e.deadline <= new Date()) {
        await this.finish(tx, e, new Date());
        return null;
      }
      const item = e.items.find((i) => i.questionId === questionId);
      if (!item) throw new NotFoundException();
      if (item.revision !== input.revision) {
        if (item.revision === input.revision + 1 && item.selected === input.selected)
          return { selected: item.selected, revision: item.revision };
        throw new ConflictException('This answer changed. Reload the exam to continue.');
      }
      const updated = await tx.examItem.update({
        where: { examId_questionId: { examId: id, questionId } },
        data: { selected: input.selected, revision: { increment: 1 } },
      });
      return { selected: updated.selected, revision: updated.revision };
    });
    if (!saved) throw new ConflictException('The exam has finished. Open the results.');
    return saved;
  }
  async history(userId: string) {
    const overdue = await this.db.examAttempt.findMany({
      where: { userId, finishedAt: null, deadline: { lte: new Date() } },
    });
    for (const e of overdue) await this.exam(userId, e.id);
    return (
      await this.db.examAttempt.findMany({
        where: { userId },
        orderBy: { startedAt: 'desc' },
        take: 50,
      })
    ).map((e) => this.summary(e));
  }
  async progress(userId: string) {
    const state = await this.state(this.db, userId);
    const relevant = { OR: [{ scope: 'federal' }, { state }] };
    const [ps, stars, attempts, recentExams] = await Promise.all([
      this.db.questionProgress.findMany({ where: { userId, question: relevant } }),
      this.db.starredQuestion.count({ where: { userId, question: relevant } }),
      this.db.learningAttempt.findMany({
        where: { userId, createdAt: { gte: new Date(Date.now() - 48 * 3600000) } },
        select: { questionId: true, createdAt: true },
      }),
      this.history(userId),
    ]);
    const total = ps.reduce((n, p) => n + p.attempts, 0),
      correct = ps.reduce((n, p) => n + p.correct, 0);
    return {
      attempted: ps.length,
      total: 310,
      accuracy: total ? Math.round((correct / total) * 100) : 0,
      incorrect: ps.filter((p) => !p.lastCorrect).length,
      starred: stars,
      today: new Set(
        attempts
          .filter((a) => berlinDay(a.createdAt) === berlinDay(new Date()))
          .map((a) => a.questionId),
      ).size,
      recentExams: recentExams.slice(0, 5),
    };
  }
}
