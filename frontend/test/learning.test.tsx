import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Learning } from '../components/learning';

vi.mock('next/navigation', () => {
  const params = new URLSearchParams();
  return { useSearchParams: () => params, useRouter: () => ({ replace: vi.fn() }) };
});
vi.mock('../components/shell', () => ({
  useProfile: () => ({ profile: { state: 'Berlin', translations: true }, setProfile: vi.fn() }),
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('starts a first learning session when the API returns an empty saved-session response', async () => {
  const question = {
    id: 'federal-001',
    scope: 'federal',
    state: null,
    number: 1,
    question: 'Eine Frage',
    answers: ['Antwort A', 'Antwort B', 'Antwort C', 'Antwort D'],
    image: null,
    translation: {
      question: 'A question',
      answers: ['Answer A', 'Answer B', 'Answer C', 'Answer D'],
    },
  };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response('', { status: 200 }))
    .mockResolvedValueOnce(
      Response.json({
        id: 'session-1',
        filter: 'all',
        scope: 'all',
        position: 0,
        revision: 0,
        cards: {},
        questions: [question],
      }),
    );
  vi.stubGlobal('fetch', fetch);
  render(<Learning />);
  expect(await screen.findByText('Eine Frage')).toBeInTheDocument();
  expect(screen.getByText('A question')).toBeInTheDocument();
  expect(fetch).toHaveBeenNthCalledWith(
    2,
    '/api/v1/learning-sessions',
    expect.objectContaining({ method: 'POST' }),
  );
  expect(screen.getAllByRole('radio')).toHaveLength(4);
});
