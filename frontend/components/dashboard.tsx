'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@clerk/nextjs';
import {
  ArrowRight,
  BookOpen,
  Check,
  ClipboardCheck,
  Star,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { Progress } from '@ein/contracts';
import { api } from '@/lib/api';
import { useProfile } from './shell';
export function Dashboard() {
  const { profile } = useProfile(),
    { user } = useUser(),
    [data, setData] = useState<Progress | null>(null),
    [error, setError] = useState('');
  useEffect(() => {
    api<Progress>('/progress')
      .then(setData)
      .catch((e) => setError(e.message));
  }, [profile.state]);
  const days = profile.examDate
    ? Math.max(
        0,
        Math.ceil((new Date(profile.examDate + 'T00:00:00').getTime() - Date.now()) / 86400000),
      )
    : null;
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">A LITTLE PRACTICE, EVERY DAY</p>
          <h1>
            Hello{user?.firstName ? ', ' + user.firstName : ''}
            <span className="heading-dot">.</span>
          </h1>
          <p className="lede">Let&apos;s take another step toward your next chapter.</p>
        </div>
        {days !== null && (
          <span className="pill">{days === 0 ? 'Exam day' : 'Exam in ' + days + ' days'}</span>
        )}
      </div>
      {error ? (
        <p role="alert" className="error">
          {error} <button onClick={() => location.reload()}>Retry</button>
        </p>
      ) : !data ? (
        <p className="loading">Loading your progress…</p>
      ) : (
        <>
          <section className="dashboard-top">
            <div className="continue-card">
              <div className="card-kicker">
                <BookOpen size={19} />
                <span>YOUR NEXT SMALL STEP</span>
              </div>
              <h2>
                Make yourself
                <br />a little more ready.
              </h2>
              <p>Pick up where you left off. One question at a time.</p>
              <Link href="/learn" className="button light">
                Continue learning <ArrowRight size={18} />
              </Link>
              <div className="continue-decoration" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
            </div>
            <div className="panel daily-card">
              <div className="section-label">
                <Target size={18} /> TODAY&apos;S GOAL
              </div>
              <div
                className="goal-ring"
                style={
                  {
                    '--progress': Math.min(100, (data.today / profile.dailyTarget) * 100) + '%',
                  } as React.CSSProperties
                }
              >
                <div>
                  <strong>
                    {data.today}
                    <span>/{profile.dailyTarget}</span>
                  </strong>
                  <small>questions practiced</small>
                </div>
              </div>
              <p>
                {data.today >= profile.dailyTarget
                  ? 'Goal complete. Nicely done!'
                  : 'A few minutes today go a long way.'}
              </p>
            </div>
          </section>
          <section className="stat-grid">
            <div className="panel stat">
              <BookOpen />
              <span>Questions explored</span>
              <strong>
                {data.attempted}
                <small> / {data.total}</small>
              </strong>
              <div className="progress-track">
                <span style={{ width: (data.attempted / data.total) * 100 + '%' }} />
              </div>
            </div>
            <div className="panel stat">
              <TrendingUp />
              <span>Learning accuracy</span>
              <strong>
                {data.accuracy}
                <small>%</small>
              </strong>
              <small>Across your checked answers</small>
            </div>
            <Link href="/learn?filter=incorrect" className="panel stat">
              <Target />
              <span>Ready for another look</span>
              <strong>{data.incorrect}</strong>
              <small>
                Review your mistakes <ArrowRight size={13} />
              </small>
            </Link>
            <Link href="/learn?filter=starred" className="panel stat">
              <Star />
              <span>Your starred questions</span>
              <strong>{data.starred}</strong>
              <small>
                A collection to come back to <ArrowRight size={13} />
              </small>
            </Link>
          </section>
          <section className="panel exam-promo">
            <div className="mini-icon">
              <ClipboardCheck />
            </div>
            <div>
              <h3>Ready for a practice run?</h3>
              <p>33 questions. 60 minutes. Just you and what you&apos;ve learned.</p>
            </div>
            <Link href="/exams" className="button secondary">
              Practice exam <ArrowRight size={17} />
            </Link>
          </section>
          <section>
            <div className="section-heading">
              <h2>Your recent exams</h2>
              <Link href="/exams">
                View all <ArrowRight size={15} />
              </Link>
            </div>
            {data.recentExams.length ? (
              <div className="panel history">
                {data.recentExams.map((e) => (
                  <Link key={e.id} href={'/exams/' + e.id}>
                    <span className="mini-icon">
                      <ClipboardCheck size={20} />
                    </span>
                    <span>
                      <strong>{e.state}</strong>
                      <small>
                        {new Date(e.startedAt).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </small>
                    </span>
                    <span className={'pill ' + (e.passed ? 'green' : '')}>
                      {e.finishedAt ? (
                        <>
                          {e.passed && <Check size={13} />} {e.score}/33 ·{' '}
                          {e.passed ? 'Passed' : 'Keep practicing'}
                        </>
                      ) : (
                        'Resume exam'
                      )}
                    </span>
                    <ArrowRight size={16} />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="panel empty-inline">
                <ClipboardCheck />
                <div>
                  <h3>Your first practice exam is waiting.</h3>
                  <p>When you take one, you&apos;ll see your results here.</p>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
