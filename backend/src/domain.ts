import { randomInt } from 'node:crypto';
import type { Question } from '@ein/contracts';

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function selectExam<T extends { scope: string; state: string | null }>(
  questions: T[],
  state: string,
): T[] {
  const federal = questions.filter((q) => q.scope === 'federal');
  const regional = questions.filter((q) => q.scope === 'state' && q.state === state);
  if (federal.length < 30 || regional.length < 3)
    throw new Error('The question catalog is incomplete.');
  return [...shuffle(federal).slice(0, 30), ...shuffle(regional).slice(0, 3)];
}
export function scoreExam(items: { selected: number | null; correctIndex: number }[]) {
  const score = items.filter((i) => i.selected === i.correctIndex).length;
  return { score, passed: score >= 17 };
}
export function publicQuestion(
  q: {
    id: string;
    scope: string;
    state: string | null;
    number: number;
    question: string;
    answers: string[];
    image: string | null;
    translations?: { locale: string; question: string; answers: string[] }[];
  },
  translations = true,
): Question {
  const en = q.translations?.find((t) => t.locale === 'en');
  return {
    id: q.id,
    scope: q.scope,
    state: q.state,
    number: q.number,
    question: q.question,
    answers: q.answers,
    image: q.image,
    translation: translations && en ? { question: en.question, answers: en.answers } : null,
  };
}
export function berlinDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
