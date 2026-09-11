import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { QuestionCard } from '../components/question-card';
const question = {
  id: 'federal-006',
  scope: 'federal',
  state: null,
  number: 6,
  question: 'Wie heißt die deutsche Verfassung?',
  answers: ['Volksgesetz', 'Bundesgesetz', 'Deutsches Gesetz', 'Grundgesetz'],
  image: null,
  translation: {
    question: 'What is the German constitution called?',
    answers: ['People’s Law', 'Federal Law', 'German Law', 'Basic Law'],
  },
};
afterEach(cleanup);
describe('question card', () => {
  it('pairs each translation with the original selectable answer', () => {
    const select = vi.fn();
    render(<QuestionCard question={question} selected={null} onSelect={select} />);
    expect(screen.getByText(question.translation.question)).toBeInTheDocument();
    const answer = screen.getByRole('radio', { name: /Grundgesetz Basic Law/ });
    fireEvent.click(answer);
    expect(select).toHaveBeenCalledWith(3);
  });
  it('hides translations and star action during strict exams', () => {
    render(
      <QuestionCard question={question} selected={null} onSelect={() => {}} translations={false} />,
    );
    expect(screen.queryByText(question.translation.question)).toBeNull();
    expect(screen.queryByText('Basic Law')).toBeNull();
    expect(screen.queryByRole('button', { name: /star/i })).toBeNull();
  });
  it('swipes left for next, right for previous, and ignores vertical scrolling', () => {
    const next = vi.fn(),
      previous = vi.fn();
    const { container } = render(
      <QuestionCard
        question={question}
        selected={null}
        onSelect={() => {}}
        learning
        onNext={next}
        onPrevious={previous}
      />,
    );
    const card = container.querySelector('article')!;
    fireEvent.touchStart(card, { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchEnd(card, { changedTouches: [{ clientX: 50, clientY: 110 }] });
    expect(next).toHaveBeenCalledOnce();
    fireEvent.touchStart(card, { touches: [{ clientX: 20, clientY: 100 }] });
    fireEvent.touchEnd(card, { changedTouches: [{ clientX: 150, clientY: 105 }] });
    expect(previous).toHaveBeenCalledOnce();
    fireEvent.touchStart(card, { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchEnd(card, { changedTouches: [{ clientX: 80, clientY: 400 }] });
    expect(next).toHaveBeenCalledOnce();
  });
});
