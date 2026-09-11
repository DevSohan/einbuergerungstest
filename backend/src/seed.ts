import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { Prisma } from '@prisma/client';
import { Database } from './database.js';
import { validateCatalog } from './catalog.js';

const root = resolve(fileURLToPath(new URL('../../source/', import.meta.url)));
const data = validateCatalog(
  JSON.parse(await readFile(resolve(root, 'questions_2025_complete.json'), 'utf8')),
);
for (const q of data.questions) if (q.image) await access(resolve(root, q.image));
const db = new Database();
try {
  await db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(8249102)`;
      await tx.catalog.upsert({
        where: { id: data.metadata.catalog_date },
        create: {
          id: data.metadata.catalog_date,
          metadata: data.metadata as Prisma.InputJsonValue,
        },
        update: { metadata: data.metadata as Prisma.InputJsonValue },
      });
      for (const q of data.questions) {
        const fields = {
          catalogId: data.metadata.catalog_date,
          scope: q.scope,
          state: q.state,
          number: q.question_number,
          question: q.question,
          answers: q.answers,
          correctIndex: q.correct_answer_index,
          image: q.image ? '/' + q.image : null,
          source: q.source as Prisma.InputJsonValue,
        };
        await tx.question.upsert({
          where: { id: q.id },
          create: { id: q.id, ...fields },
          update: fields,
        });
        for (const [locale, t] of Object.entries(q.translation))
          await tx.questionTranslation.upsert({
            where: { questionId_locale: { questionId: q.id, locale } },
            create: { questionId: q.id, locale, ...t },
            update: t,
          });
      }
    },
    { timeout: 60000 },
  );
  console.log('Imported 460 questions and translations; existing learning progress preserved.');
} finally {
  await db.$disconnect();
}
