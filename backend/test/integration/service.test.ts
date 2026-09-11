import 'reflect-metadata';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Database } from '../../src/database.js';
import { AppService } from '../../src/service.js';

// Run only against a dedicated database with the catalog already seeded.
if (!process.env.DATABASE_URL?.includes('ein_test'))
  throw new Error('Integration tests require a dedicated ein_test database.');
const db = new Database(),
  app = new AppService(db),
  user = 'test_' + randomUUID(),
  other = 'test_' + randomUUID();
after(async () => {
  await db.userProfile.deleteMany({ where: { id: { in: [user, other] } } });
  await db.$disconnect();
});
test('authenticated profile, learning, isolation, exam saving, and expiry', async () => {
  await app.profile(user);
  await app.profile(other);
  await assert.rejects(app.newExam(user));
  const profile = { state: 'Berlin' as const, dailyTarget: 20, examDate: null, translations: true };
  await app.updateProfile(user, profile);
  await app.updateProfile(other, profile);
  const session = await app.newSession(user, { filter: 'all', scope: 'all', shuffle: false });
  assert.ok(session);
  assert.equal(session.questions.length, 310);
  assert.equal(await app.getSession(other, session.id), null);
  const q = session.questions[0]!;
  await app.star(user, q.id, true);
  await app.star(user, q.id, true);
  assert.equal(
    (await app.listQuestions(user, { filter: 'starred', scope: 'all', shuffle: false })).length,
    1,
  );
  assert.equal(
    (await app.listQuestions(other, { filter: 'starred', scope: 'all', shuffle: false })).length,
    0,
  );
  const input = {
    sessionId: session.id,
    questionId: q.id,
    selected: 0,
    submissionId: randomUUID(),
  };
  const [a, b] = await Promise.all([app.check(user, input), app.check(user, input)]);
  assert.deepEqual(a, b);
  assert.equal(await db.learningAttempt.count({ where: { userId: user } }), 1);
  assert.equal((await app.progress(user)).today, 1);
  await assert.rejects(app.check(other, input));
  const latest = await app.getSession(user, session.id);
  assert.ok(latest);
  await assert.rejects(app.patchSession(user, session.id, { position: 1, revision: 0 }));
  await app.patchSession(user, session.id, { position: 1, revision: latest.revision });
  const [e1, e2] = await Promise.all([app.newExam(user), app.newExam(user)]);
  assert.equal(e1.id, e2.id);
  assert.equal(e1.questions.length, 33);
  assert.equal(
    e1.questions.every((q) => !('correctIndex' in q) && q.translation === null),
    true,
  );
  await assert.rejects(app.exam(other, e1.id));
  await assert.rejects(app.exam(user, e1.id, false, true));
  const first = e1.questions[0];
  await app.answer(user, e1.id, first.id, { selected: 1, revision: 0 });
  assert.deepEqual(await app.answer(user, e1.id, first.id, { selected: 1, revision: 0 }), {
    selected: 1,
    revision: 1,
  });
  await assert.rejects(app.answer(user, e1.id, first.id, { selected: 2, revision: 0 }));
  await app.updateProfile(user, { ...profile, state: 'Bayern' });
  assert.equal((await app.exam(user, e1.id)).state, 'Berlin');
  const [r1, r2] = await Promise.all([app.exam(user, e1.id, true), app.exam(user, e1.id, true)]);
  assert.equal(r1.score, r2.score);
  assert.equal(r1.finishedAt, r2.finishedAt);
  assert.ok(r1.questions[0].translation);
  assert.ok('correctIndex' in r1.questions[0]);
  await assert.rejects(app.answer(user, e1.id, first.id, { selected: 2, revision: 1 }));
  const expired = await app.newExam(user);
  assert.equal(expired.state, 'Bayern');
  await db.examAttempt.update({
    where: { id: expired.id },
    data: { deadline: new Date(Date.now() - 1000) },
  });
  await assert.rejects(
    app.answer(user, expired.id, expired.questions[0].id, { selected: 0, revision: 0 }),
  );
  assert.ok((await app.exam(user, expired.id)).finishedAt);
});
