'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@base-ui/react/button';
import { Dialog } from '@base-ui/react/dialog';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCheck,
  Clock,
  Flag,
  GraduationCap,
} from 'lucide-react';
import type { Exam, ExamSummary } from '@ein/contracts';
import { api, json } from '@/lib/api';
import { useProfile } from './shell';
import { QuestionCard } from './question-card';

export function Exams() {
  const { profile } = useProfile(),
    router = useRouter();
  const [history, setHistory] = useState<ExamSummary[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    api<ExamSummary[]>('/exams')
      .then(setHistory)
      .catch((e) => setError(e.message));
  }, []);
  async function start() {
    setBusy(true);
    setError('');
    try {
      const e = await api<Exam>('/exams', { method: 'POST' });
      router.push('/exams/' + e.id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <>
      <p className="eyebrow">PUT YOUR KNOWLEDGE INTO PRACTICE</p>
      <h1>
        A rehearsal for the real thing<span className="heading-dot">.</span>
      </h1>
      <p className="lede">Take a breath. You&apos;ve been preparing for this.</p>
      <section className="panel exam-intro">
        <div className="mini-icon">
          <GraduationCap size={30} />
        </div>
        <h2>Your practice Einbürgerungstest</h2>
        <p>30 questions about Germany and 3 about {profile.state}.</p>
        <div className="exam-facts">
          <div>
            <ClipboardCheck />
            <strong>33 questions</strong>
            <span>One correct answer each</span>
          </div>
          <div>
            <Clock />
            <strong>60 minutes</strong>
            <span>The timer keeps running</span>
          </div>
          <div>
            <Check />
            <strong>17 to pass</strong>
            <span>Results after submission</span>
          </div>
        </div>
        <div className="exam-note">
          <strong>Practice under exam conditions</strong>
          <p>
            Questions are in German. Translations and correct answers appear in your review
            afterward. You can change your answers before submitting.
          </p>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <Button className="button" onClick={start} disabled={busy}>
          {busy
            ? 'Preparing your exam…'
            : history.some((e) => !e.finishedAt)
              ? 'Resume active exam'
              : 'Start practice exam'}
          <ArrowRight size={17} />
        </Button>
        <p className="micro">Independent practice simulation using the May 2025 catalog.</p>
      </section>
      <div className="section-heading">
        <h2>Exam history</h2>
      </div>
      {history.length ? (
        <div className="panel history">
          {history.map((e) => (
            <Link key={e.id} href={'/exams/' + e.id}>
              <ClipboardCheck size={22} />
              <span>
                <strong>{e.state}</strong>
                <small>{new Date(e.startedAt).toLocaleString('en-GB')}</small>
              </span>
              <span className={'pill ' + (e.passed ? 'green' : '')}>
                {e.finishedAt
                  ? e.score + '/33 · ' + (e.passed ? 'Passed' : 'Keep practicing')
                  : 'In progress'}
              </span>
              <ArrowRight size={16} />
            </Link>
          ))}
        </div>
      ) : (
        <div className="panel empty-inline">
          <p>Your completed exams will appear here.</p>
        </div>
      )}
    </>
  );
}

export function ExamRunner({ id }: { id: string }) {
  const [exam, setExam] = useState<Exam | null>(null),
    [position, setPosition] = useState(0),
    [remaining, setRemaining] = useState(3600),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [confirm, setConfirm] = useState(false),
    [saveState, setSaveState] = useState('All answers saved');
  const lock = useRef(false),
    deadline = useRef(0),
    pending = useRef<{ questionId: string; selected: number | null; revision: number } | null>(
      null,
    ),
    expiryRequested = useRef(false);
  const load = useCallback(async () => {
    try {
      const data = await api<Exam>('/exams/' + id);
      setExam(data);
      deadline.current =
        performance.now() +
        Math.max(0, new Date(data.deadline).getTime() - new Date(data.serverNow).getTime());
      setRemaining(Math.max(0, Math.ceil((deadline.current - performance.now()) / 1000)));
      setError('');
      pending.current = null;
      setSaveState('All answers saved');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const resume = () => {
      if (document.visibilityState === 'visible' && !lock.current && !pending.current) void load();
    };
    document.addEventListener('visibilitychange', resume);
    return () => document.removeEventListener('visibilitychange', resume);
  }, [load]);
  useEffect(() => {
    if (!exam || exam.finishedAt) return;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline.current - performance.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0 && !lock.current && !expiryRequested.current) {
        expiryRequested.current = true;
        void load().finally(() => {
          expiryRequested.current = false;
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [exam?.finishedAt, !!exam, load]);
  async function save(questionId: string, selected: number | null, revision: number) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setSaveState('Saving…');
    pending.current = { questionId, selected, revision };
    try {
      const answer = await api<{ selected: number | null; revision: number }>(
        '/exams/' + id + '/answers/' + questionId,
        json('PUT', { selected, revision }),
      );
      setExam((current) =>
        current
          ? {
              ...current,
              questions: current.questions.map((q) =>
                q.id === questionId ? { ...q, ...answer } : q,
              ),
            }
          : current,
      );
      pending.current = null;
      setSaveState('All answers saved');
    } catch (e) {
      setError((e as Error).message);
      setSaveState('Answer not saved');
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  async function submit() {
    if (lock.current || pending.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      setExam(await api<Exam>('/exams/' + id + '/submit', { method: 'POST' }));
      setConfirm(false);
      setPosition(0);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const q = exam?.questions[position],
    answered = exam?.questions.filter((q) => q.selected !== null).length ?? 0,
    finished = !!exam?.finishedAt;
  return (
    <>
      {error && (
        <div className="error" role="alert">
          {error}{' '}
          {pending.current && remaining > 0 ? (
            <Button
              className="text-button"
              disabled={busy}
              onClick={() => {
                const p = pending.current;
                if (p) void save(p.questionId, p.selected, p.revision);
              }}
            >
              Retry save
            </Button>
          ) : (
            <Button className="text-button" onClick={() => void load()}>
              Reload
            </Button>
          )}
        </div>
      )}
      {!exam || !q ? (
        <p className="loading">Preparing your exam…</p>
      ) : (
        <>
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                {finished ? 'YOUR PRACTICE EXAM RESULTS' : 'EXAM IN PROGRESS'}
              </p>
              <h1>
                {finished
                  ? exam.passed
                    ? 'You did it.'
                    : 'Every attempt is progress.'
                  : 'You’ve got this.'}
              </h1>
              <p className="lede">
                {exam.state} ·{' '}
                {finished ? 'Review each question below.' : answered + ' of 33 questions answered'}
              </p>
            </div>
            {!finished && (
              <div
                className={'exam-timer ' + (remaining < 300 ? 'urgent' : '')}
                role="timer"
                aria-label="Time remaining"
              >
                <Clock size={19} />
                {String(Math.floor(remaining / 60)).padStart(2, '0')}:
                {String(remaining % 60).padStart(2, '0')}
              </div>
            )}
          </div>
          {finished && (
            <section className={'panel result-banner ' + (exam.passed ? 'passed' : '')}>
              <div className="result-score">
                {exam.score}
                <span>/33</span>
              </div>
              <div>
                <h2>{exam.passed ? 'Practice exam passed' : 'Keep going — you’re learning'}</h2>
                <p>
                  You need 17 correct answers to pass. Completed in{' '}
                  {Math.max(
                    0,
                    Math.ceil(
                      (new Date(exam.finishedAt!).getTime() - new Date(exam.startedAt).getTime()) /
                        60000,
                    ),
                  )}{' '}
                  minutes.
                </p>
                <Link className="button secondary small" href="/exams">
                  Back to exams <ArrowRight size={15} />
                </Link>
              </div>
            </section>
          )}
          <div className="exam-layout">
            <div>
              <QuestionCard
                question={q}
                selected={q.selected}
                onSelect={(selected) => void save(q.id, selected, q.revision)}
                translations={finished}
                disabled={busy || finished || remaining === 0 || !!pending.current}
                result={
                  finished && q.correctIndex !== undefined
                    ? {
                        selected: q.selected ?? -1,
                        correct: q.selected === q.correctIndex,
                        correctIndex: q.correctIndex,
                      }
                    : undefined
                }
              />
              {finished && q.selected === null && (
                <p className="micro">You left this question unanswered.</p>
              )}
              <div className="question-actions">
                <Button
                  className="button secondary"
                  onClick={() => setPosition((p) => p - 1)}
                  disabled={position === 0 || busy}
                >
                  <ArrowLeft size={17} /> Previous
                </Button>
                {!finished && (
                  <Button
                    className="text-button"
                    disabled={busy || remaining === 0 || q.selected === null || !!pending.current}
                    onClick={() => void save(q.id, null, q.revision)}
                  >
                    Clear answer
                  </Button>
                )}
                <Button
                  className="button secondary"
                  onClick={() => setPosition((p) => p + 1)}
                  disabled={position === 32 || busy}
                >
                  Next <ArrowRight size={17} />
                </Button>
              </div>
            </div>
            <aside className="panel question-navigator">
              <h3>{finished ? 'Review questions' : 'Your questions'}</h3>
              <p>{finished ? 'Choose a question to review.' : 'You can return to any question.'}</p>
              <nav className="question-grid" aria-label="Exam questions">
                {exam.questions.map((item, index) => (
                  <Button
                    key={item.id}
                    onClick={() => setPosition(index)}
                    disabled={busy}
                    className={
                      (position === index ? 'current ' : '') +
                      (finished
                        ? item.selected === item.correctIndex
                          ? 'correct'
                          : 'wrong'
                        : item.selected !== null
                          ? 'answered'
                          : '')
                    }
                    aria-label={
                      'Question ' +
                      (index + 1) +
                      (item.selected === null ? ', unanswered' : ', answered')
                    }
                    aria-current={position === index ? 'step' : undefined}
                  >
                    {index + 1}
                  </Button>
                ))}
              </nav>
              {!finished && (
                <>
                  <p className="save-status" role="status">
                    {busy ? 'Saving…' : saveState}
                  </p>
                  <Dialog.Root open={confirm} onOpenChange={setConfirm}>
                    <Dialog.Trigger className="button full" disabled={busy || !!pending.current}>
                      <Flag size={16} /> Submit exam
                    </Dialog.Trigger>
                    <Dialog.Portal>
                      <Dialog.Backdrop className="dialog-backdrop" />
                      <Dialog.Popup className="dialog">
                        <Dialog.Title>Ready to submit?</Dialog.Title>
                        <Dialog.Description>
                          {33 - answered
                            ? `You have ${33 - answered} unanswered questions. These will count as incorrect.`
                            : 'You have answered all 33 questions.'}{' '}
                          Once submitted, your answers cannot be changed.
                        </Dialog.Description>
                        <div className="actions">
                          <Dialog.Close className="button secondary" disabled={busy}>
                            Keep reviewing
                          </Dialog.Close>
                          <Button
                            className="button"
                            disabled={busy || !!pending.current}
                            onClick={() => void submit()}
                          >
                            {busy ? 'Submitting…' : 'Submit exam'}
                          </Button>
                        </div>
                      </Dialog.Popup>
                    </Dialog.Portal>
                  </Dialog.Root>
                </>
              )}
            </aside>
          </div>
        </>
      )}
    </>
  );
}
