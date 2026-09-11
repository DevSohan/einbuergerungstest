import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { states, profileInput } from '@ein/contracts';
import { validateCatalog } from '../src/catalog.js';
import { berlinDay, publicQuestion, scoreExam, selectExam, shuffle } from '../src/domain.js';
const data = validateCatalog(
  JSON.parse(
    await readFile(new URL('../../source/questions_2025_complete.json', import.meta.url), 'utf8'),
  ),
);
test('catalog is complete and all 43 images exist', async () => {
  assert.equal(data.questions.length, 460);
  const images = data.questions.filter((q) => q.image);
  assert.equal(images.length, 43);
  await Promise.all(
    images.map((q) => access(new URL('../../frontend/public/' + q.image, import.meta.url))),
  );
});
test('every state gets 30 federal and 3 distinct relevant questions', () => {
  for (const state of states)
    for (let run = 0; run < 20; run++) {
      const exam = selectExam(data.questions, state);
      assert.equal(exam.length, 33);
      assert.equal(new Set(exam.map((q) => q.id)).size, 33);
      assert.equal(exam.filter((q) => q.scope === 'federal').length, 30);
      assert.equal(exam.filter((q) => q.state === state).length, 3);
    }
});
test('16 fails, 17 passes, and unanswered questions count as incorrect', () => {
  const items = Array.from({ length: 33 }, (_, i) => ({
    correctIndex: 0,
    selected: i < 16 ? 0 : null,
  }));
  assert.deepEqual(scoreExam(items), { score: 16, passed: false });
  items[16].selected = 0;
  assert.deepEqual(scoreExam(items), { score: 17, passed: true });
});
test('public questions expose neither correctness nor internal metadata', () => {
  const q = data.questions[0];
  const output = publicQuestion({
    ...q,
    number: q.question_number,
    correctIndex: q.correct_answer_index,
    translations: [{ locale: 'en', ...q.translation.en }],
  });
  assert.equal(output.answers[0], q.answers[0]);
  assert.equal(output.translation?.answers[0], q.translation.en.answers[0]);
  assert.equal('correctIndex' in output, false);
  assert.equal('correct_answer' in output, false);
  assert.equal('source' in output, false);
  assert.equal(publicQuestion({ ...q, number: 1 }, false).translation, null);
});
test('daily goals use Berlin midnight including summer time', () => {
  assert.equal(berlinDay(new Date('2026-06-01T22:30:00Z')), '2026-06-02');
  assert.equal(berlinDay(new Date('2026-01-01T23:30:00Z')), '2026-01-02');
});
test('invalid catalog keys and profile fields are rejected', () => {
  const invalid = structuredClone(data);
  invalid.questions[0].correct_answer_index = 0;
  assert.throws(() => validateCatalog(invalid));
  assert.equal(
    profileInput.safeParse({ state: 'Berlin', dailyTarget: 0, examDate: null, translations: true })
      .success,
    false,
  );
  assert.equal(
    profileInput.safeParse({
      state: 'Berlin',
      dailyTarget: 20,
      examDate: '2026-02-30',
      translations: true,
    }).success,
    false,
  );
});
test('shuffle preserves its input and all values', () => {
  const input = [1, 2, 3, 4];
  assert.deepEqual(shuffle(input).sort(), input);
  assert.deepEqual(input, [1, 2, 3, 4]);
});
