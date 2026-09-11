'use client';
import { useRef, useState } from 'react';
import { Button } from '@base-ui/react/button';
import { Dialog } from '@base-ui/react/dialog';
import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { Check, Expand, Star, X } from 'lucide-react';
import type { Question, CheckedAnswer } from '@ein/contracts';

export function QuestionCard({
  question,
  selected,
  onSelect,
  translations = true,
  result,
  disabled = false,
  onStar,
  onNext,
  onPrevious,
  learning = false,
}: {
  question: Question;
  selected: number | null;
  onSelect: (value: number) => void;
  translations?: boolean;
  result?: CheckedAnswer;
  disabled?: boolean;
  onStar?: () => void;
  onNext?: () => void;
  onPrevious?: () => void;
  learning?: boolean;
}) {
  const pointer = useRef<{ x: number; y: number } | null>(null),
    [direction, setDirection] = useState('');
  return (
    <article
      className={'panel question-card ' + direction}
      style={learning ? { touchAction: 'pan-y' } : undefined}
      onTouchStart={(e) => {
        if (
          !learning ||
          disabled ||
          (e.target as HTMLElement).closest('button,input,[role="radio"]')
        )
          return;
        const p = e.touches[0];
        pointer.current = { x: p.clientX, y: p.clientY };
      }}
      onTouchEnd={(e) => {
        if (!pointer.current || !learning || disabled) return;
        const p = e.changedTouches[0],
          dx = p.clientX - pointer.current.x,
          dy = p.clientY - pointer.current.y;
        pointer.current = null;
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.8) {
          setDirection(dx < 0 ? 'slide-left' : 'slide-right');
          setTimeout(() => setDirection(''), 220);
          if (dx < 0) onNext?.();
          else onPrevious?.();
        }
      }}
      onTouchCancel={() => {
        pointer.current = null;
      }}
    >
      <div className="question-meta">
        <span className="eyebrow">
          {question.scope === 'federal' ? 'GERMANY' : question.state?.toUpperCase()} · QUESTION{' '}
          {String(question.number).padStart(3, '0')}
        </span>
        {onStar && (
          <Button
            className={'icon-button star-button ' + (question.starred ? 'is-starred' : '')}
            aria-label={question.starred ? 'Remove star' : 'Star question'}
            aria-pressed={!!question.starred}
            onClick={onStar}
            disabled={disabled}
          >
            <Star size={21} fill={question.starred ? 'currentColor' : 'none'} />
          </Button>
        )}
      </div>
      <h2 lang="de">{question.question}</h2>
      {translations && question.translation && (
        <p className="translation question-translation" lang="en">
          {question.translation.question}
        </p>
      )}
      {question.image && (
        <Dialog.Root>
          <Dialog.Trigger className="question-image">
            <img
              src={question.image}
              alt="Illustration accompanying this question; select to enlarge"
            />
            <span>
              <Expand size={15} /> Enlarge image
            </span>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="dialog-backdrop" />
            <Dialog.Popup className="dialog image-dialog">
              <Dialog.Title>Question illustration</Dialog.Title>
              <img src={question.image} alt="Enlarged question illustration" />
              <Dialog.Close className="button secondary">Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      <RadioGroup
        className="answers"
        value={selected === null ? '' : String(selected)}
        onValueChange={(value) => onSelect(Number(value))}
        disabled={disabled || !!result}
        aria-label="Answer choices"
      >
        {question.answers.map((answer, index) => (
          <Radio.Root
            key={index}
            value={String(index)}
            className={
              'answer ' +
              (result?.correctIndex === index ? 'answer-correct' : '') +
              ' ' +
              (result && result.selected === index && !result.correct ? 'answer-wrong' : '')
            }
          >
            <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
            <span className="answer-text">
              <span lang="de">{answer}</span>{' '}
              {translations && question.translation && (
                <span className="translation" lang="en">
                  {question.translation.answers[index]}
                </span>
              )}
            </span>
            <Radio.Indicator className="answer-indicator">
              <Check size={16} />
            </Radio.Indicator>
            {result?.correctIndex === index && selected !== index && <Check size={18} />}
          </Radio.Root>
        ))}
      </RadioGroup>
      {result && (
        <div
          role="status"
          className={'answer-feedback ' + (result.correct ? 'success' : 'incorrect')}
        >
          {result.correct ? <Check size={19} /> : <X size={19} />}
          <div>
            <strong>
              {result.correct ? 'That’s right. One step closer.' : 'A good one to remember.'}
            </strong>
            <p>
              {result.correct
                ? 'You’ve got this question.'
                : 'The correct answer is ' +
                  String.fromCharCode(65 + result.correctIndex) +
                  '. You can come back and try again.'}
            </p>
          </div>
        </div>
      )}
    </article>
  );
}
