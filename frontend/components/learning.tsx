'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@base-ui/react/button';
import { Switch } from '@base-ui/react/switch';
import { ArrowLeft, ArrowRight, Shuffle, Languages, BookOpen } from 'lucide-react';
import type { LearningSession, Profile } from '@ein/contracts';
import { api, json } from '@/lib/api';
import { useProfile } from './shell';
import { QuestionCard } from './question-card';

export function Learning() {
  const { profile, setProfile } = useProfile(),
    params = useSearchParams(),
    router = useRouter();
  const [session, setSession] = useState<LearningSession | null>(null),
    [filter, setFilter] = useState('all'),
    [scope, setScope] = useState('all'),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const lock = useRef(false),
    submission = useRef<{ key: string; id: string } | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const f = params.get('filter');
      const saved = await api<LearningSession | null>('/learning-sessions');
      const s =
        f && saved?.filter !== f
          ? await api<LearningSession>(
              '/learning-sessions',
              json('POST', { filter: f, scope: 'all' }),
            )
          : saved;
      if (s) {
        setSession(s);
        setFilter(s.filter);
        setScope(s.scope);
      } else setSession(await api<LearningSession>('/learning-sessions', json('POST', {})));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [params, profile.state]);
  useEffect(() => {
    void load();
  }, [load]);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const q = session?.questions[session.position],
    card = q ? session?.cards[q.id] : undefined;
  async function patch(body: Record<string, unknown>) {
    if (!session) return;
    const updated = await api<LearningSession>(
      '/learning-sessions/' + session.id,
      json('PATCH', { position: session.position, revision: session.revision, ...body }),
    );
    setSession(updated);
  }
  function navigate(delta: number) {
    if (!session) return;
    const position = session.position + delta;
    if (position < 0 || position >= session.questions.length) return;
    void run(() => patch({ position }));
  }
  function start(shuffle = false) {
    void run(async () => {
      const next = await api<LearningSession>(
        '/learning-sessions',
        json('POST', { filter, scope, shuffle }),
      );
      setSession(next);
      submission.current = null;
      if (params.has('filter')) router.replace('/learn');
    });
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">UNDERSTAND. PRACTICE. REMEMBER.</p>
          <h1>
            One question at a time<span className="heading-dot">.</span>
          </h1>
          <p className="lede">A little progress today is a little more confidence tomorrow.</p>
        </div>
        <span className="pill">
          <BookOpen size={14} /> Learning
        </span>
      </div>
      <div className="learning-toolbar">
        <div className="filter-controls">
          <label className="sr-only" htmlFor="filter">
            Learning filter
          </label>
          <select
            id="filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            disabled={busy}
          >
            <option value="all">All questions</option>
            <option value="unanswered">Unanswered</option>
            <option value="incorrect">Incorrect</option>
            <option value="starred">Starred</option>
          </select>
          <label className="sr-only" htmlFor="scope">
            Question scope
          </label>
          <select
            id="scope"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            disabled={busy}
          >
            <option value="all">Germany + {profile.state}</option>
            <option value="federal">Federal only</option>
            <option value="state">State only</option>
          </select>
          <Button className="button secondary small" disabled={busy} onClick={() => start()}>
            Apply
          </Button>
          <Button
            className="icon-button"
            aria-label="Start shuffled session"
            disabled={busy}
            onClick={() => start(true)}
          >
            <Shuffle size={18} />
          </Button>
        </div>
        <label className="translation-toggle">
          <Languages size={17} />
          <span>English</span>
          <Switch.Root
            className="switch"
            checked={profile.translations}
            disabled={busy}
            onCheckedChange={(value) =>
              void run(async () => {
                setProfile(
                  await api<Profile>(
                    '/me',
                    json('PATCH', {
                      state: profile.state,
                      examDate: profile.examDate,
                      dailyTarget: profile.dailyTarget,
                      translations: value,
                    }),
                  ),
                );
              })
            }
          >
            <Switch.Thumb className="switch-thumb" />
          </Switch.Root>
        </label>
      </div>
      {error && (
        <div className="error" role="alert">
          {error}{' '}
          <Button className="text-button" onClick={() => void load()}>
            Reload
          </Button>
        </div>
      )}
      {loading ? (
        <p className="loading">Finding your place…</p>
      ) : session && q ? (
        <>
          <div className="learning-progress">
            <span>
              Question <strong>{session.position + 1}</strong> of {session.questions.length}
            </span>
            <span>{busy ? 'Saving…' : 'Progress saved'}</span>
          </div>
          <div className="progress-track">
            <span
              style={{ width: ((session.position + 1) / session.questions.length) * 100 + '%' }}
            />
          </div>
          <QuestionCard
            question={q}
            selected={card?.selected ?? null}
            result={card?.result}
            onSelect={(selected) => void run(() => patch({ questionId: q.id, selected }))}
            disabled={busy}
            learning
            translations={profile.translations}
            onStar={() =>
              void run(async () => {
                const result = await api<{ starred: boolean }>('/stars/' + q.id, {
                  method: q.starred ? 'DELETE' : 'PUT',
                });
                setSession({
                  ...session,
                  questions: session.questions.map((item) =>
                    item.id === q.id ? { ...item, starred: result.starred } : item,
                  ),
                });
              })
            }
            onNext={() => navigate(1)}
            onPrevious={() => navigate(-1)}
          />
          <div className="question-actions">
            <Button
              className="button secondary"
              onClick={() => navigate(-1)}
              disabled={busy || session.position === 0}
            >
              <ArrowLeft size={17} />
              <span>Previous</span>
            </Button>
            <div>
              {card?.result ? (
                <Button
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await patch({ questionId: q.id, retry: true });
                      submission.current = null;
                    })
                  }
                >
                  Try again
                </Button>
              ) : (
                <Button
                  className="button"
                  disabled={busy || card?.selected == null}
                  onClick={() =>
                    void run(async () => {
                      const key = session.id + ':' + q.id;
                      if (submission.current?.key !== key)
                        submission.current = { key, id: crypto.randomUUID() };
                      await api(
                        '/learning-attempts',
                        json('POST', {
                          sessionId: session.id,
                          questionId: q.id,
                          selected: card?.selected,
                          submissionId: submission.current.id,
                        }),
                      );
                      setSession(await api<LearningSession>('/learning-sessions/' + session.id));
                      submission.current = null;
                    })
                  }
                >
                  Check answer
                </Button>
              )}
            </div>
            <Button
              className="button secondary"
              onClick={() => navigate(1)}
              disabled={busy || session.position === session.questions.length - 1}
            >
              <span>Next</span>
              <ArrowRight size={17} />
            </Button>
          </div>
          <p className="swipe-hint">On mobile, swipe left for next · right for previous</p>
        </>
      ) : (
        <div className="panel empty-state">
          <BookOpen />
          <h2>A fresh start</h2>
          <p>Choose a filter above to begin a learning session.</p>
        </div>
      )}
    </>
  );
}
