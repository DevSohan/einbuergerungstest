import { z } from 'zod';
import { states } from '@ein/contracts';
export const catalogSchema = z.object({
  metadata: z.object({ catalog_date: z.string() }).passthrough(),
  questions: z.array(
    z.object({
      id: z.string(),
      scope: z.enum(['federal', 'state']),
      state: z.enum(states).nullable(),
      question_number: z.number().int().positive(),
      question: z.string().min(1),
      answers: z.array(z.string().min(1)).length(4),
      correct_answer: z.number().int().min(1).max(4),
      correct_answer_index: z.number().int().min(0).max(3),
      correct_answer_text: z.string(),
      image: z.string().nullable(),
      source: z.record(z.string(), z.unknown()),
      translation: z.record(
        z.string(),
        z.object({ question: z.string().min(1), answers: z.array(z.string().min(1)).length(4) }),
      ),
    }),
  ),
});
export function validateCatalog(raw: unknown) {
  const data = catalogSchema.parse(raw),
    qs = data.questions;
  if (qs.length !== 460 || new Set(qs.map((q) => q.id)).size !== 460)
    throw new Error('Expected 460 unique questions.');
  if (qs.filter((q) => q.scope === 'federal' && q.state === null).length !== 300)
    throw new Error('Expected 300 federal questions.');
  for (const state of states)
    if (qs.filter((q) => q.state === state && q.scope === 'state').length !== 10)
      throw new Error('Expected 10 questions for ' + state);
  for (const q of qs) {
    if (
      q.correct_answer_index + 1 !== q.correct_answer ||
      q.answers[q.correct_answer_index] !== q.correct_answer_text ||
      !q.translation.en
    )
      throw new Error('Invalid answer or translation: ' + q.id);
    if (q.image && (!q.image.startsWith('images/') || q.image.includes('..')))
      throw new Error('Invalid image path.');
  }
  return data;
}
