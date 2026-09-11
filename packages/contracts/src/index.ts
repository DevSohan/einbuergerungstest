import { z } from 'zod';

export const states = [
  'Baden-Württemberg',
  'Bayern',
  'Berlin',
  'Brandenburg',
  'Bremen',
  'Hamburg',
  'Hessen',
  'Mecklenburg-Vorpommern',
  'Niedersachsen',
  'Nordrhein-Westfalen',
  'Rheinland-Pfalz',
  'Saarland',
  'Sachsen',
  'Sachsen-Anhalt',
  'Schleswig-Holstein',
  'Thüringen',
] as const;
export const profileInput = z
  .object({
    state: z.enum(states),
    examDate: z.iso.date().nullable(),
    dailyTarget: z.number().int().min(1).max(310),
    translations: z.boolean(),
  })
  .strict();
export const sessionInput = z
  .object({
    filter: z.enum(['all', 'unanswered', 'incorrect', 'starred']).default('all'),
    scope: z.enum(['all', 'federal', 'state']).default('all'),
    shuffle: z.boolean().default(false),
  })
  .strict();
export const sessionPatch = z
  .object({
    position: z.number().int().min(0),
    questionId: z.string().optional(),
    selected: z.number().int().min(0).max(3).nullable().optional(),
    retry: z.boolean().optional(),
    revision: z.number().int().min(0),
  })
  .strict();
export const attemptInput = z
  .object({
    sessionId: z.string().uuid(),
    questionId: z.string(),
    selected: z.number().int().min(0).max(3),
    submissionId: z.string().uuid(),
  })
  .strict();
export const examAnswerInput = z
  .object({
    selected: z.number().int().min(0).max(3).nullable(),
    revision: z.number().int().min(0),
  })
  .strict();
export const profileSchema = z.object({
  id: z.string(),
  state: z.string().nullable(),
  examDate: z.string().nullable(),
  dailyTarget: z.number(),
  translations: z.boolean(),
});
export const questionSchema = z.object({
  id: z.string(),
  scope: z.string(),
  state: z.string().nullable(),
  number: z.number(),
  question: z.string(),
  answers: z.array(z.string()),
  image: z.string().nullable(),
  translation: z.object({ question: z.string(), answers: z.array(z.string()) }).nullable(),
  starred: z.boolean().optional(),
});
export const checkedAnswerSchema = z.object({
  selected: z.number(),
  correct: z.boolean(),
  correctIndex: z.number(),
});
export const cardStateSchema = z.object({
  selected: z.number().nullable(),
  result: checkedAnswerSchema.optional(),
});
export const learningSessionSchema = z.object({
  id: z.string(),
  state: z.string(),
  position: z.number(),
  revision: z.number(),
  filter: z.string(),
  scope: z.string(),
  questions: z.array(questionSchema),
  cards: z.record(z.string(), cardStateSchema),
});
export const examSummarySchema = z.object({
  id: z.string(),
  state: z.string(),
  startedAt: z.string(),
  deadline: z.string(),
  finishedAt: z.string().nullable(),
  score: z.number().nullable(),
  passed: z.boolean().nullable(),
});
export const examSchema = examSummarySchema.extend({
  serverNow: z.string(),
  questions: z.array(
    questionSchema.extend({
      selected: z.number().nullable(),
      revision: z.number(),
      correctIndex: z.number().optional(),
    }),
  ),
});
export const progressSchema = z.object({
  attempted: z.number(),
  total: z.number(),
  accuracy: z.number(),
  incorrect: z.number(),
  starred: z.number(),
  today: z.number(),
  recentExams: z.array(examSummarySchema),
});
// Frontend types are derived from the same schemas that describe the HTTP API.
export type Profile = z.infer<typeof profileSchema>;
export type Question = z.infer<typeof questionSchema>;
export type CheckedAnswer = z.infer<typeof checkedAnswerSchema>;
export type CardState = z.infer<typeof cardStateSchema>;
export type LearningSession = z.infer<typeof learningSessionSchema>;
export type ExamSummary = z.infer<typeof examSummarySchema>;
export type Exam = z.infer<typeof examSchema>;
export type Progress = z.infer<typeof progressSchema>;

export function openApiDocument() {
  const paths: Record<string, Record<string, unknown>> = {};
  const routes: [string, string, z.ZodType, z.ZodType?][] = [
    ['/me', 'get', profileSchema],
    ['/me', 'patch', profileSchema, profileInput],
    ['/states', 'get', z.array(z.string())],
    ['/questions', 'get', z.array(questionSchema)],
    ['/learning-sessions', 'get', learningSessionSchema.nullable()],
    ['/learning-sessions', 'post', learningSessionSchema, sessionInput],
    ['/learning-sessions/{id}', 'get', learningSessionSchema.nullable()],
    ['/learning-sessions/{id}', 'patch', learningSessionSchema, sessionPatch],
    ['/learning-attempts', 'post', checkedAnswerSchema, attemptInput],
    ['/stars/{questionId}', 'put', z.object({ starred: z.boolean() })],
    ['/stars/{questionId}', 'delete', z.object({ starred: z.boolean() })],
    ['/progress', 'get', progressSchema],
    ['/exams', 'get', z.array(examSummarySchema)],
    ['/exams', 'post', examSchema],
    ['/exams/{id}', 'get', examSchema],
    ['/exams/{id}/results', 'get', examSchema],
    ['/exams/{id}/submit', 'post', examSchema],
    [
      '/exams/{id}/answers/{questionId}',
      'put',
      z.object({ selected: z.number().nullable(), revision: z.number() }),
      examAnswerInput,
    ],
  ];
  for (const [path, method, response, input] of routes) {
    const parameters = [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({
      name: m[1],
      in: 'path',
      required: true,
      schema: { type: 'string' },
    }));
    const status = method === 'post' ? '201' : '200';
    paths[path] = {
      ...paths[path],
      [method]: {
        operationId: method + path.replace(/[^a-zA-Z]/g, '_'),
        security: [{ clerk: [] }],
        parameters,
        ...(input
          ? {
              requestBody: {
                required: true,
                content: { 'application/json': { schema: z.toJSONSchema(input) } },
              },
            }
          : {}),
        responses: {
          [status]: {
            description: 'Success',
            content: { 'application/json': { schema: z.toJSONSchema(response) } },
          },
          '400': { description: 'Invalid input' },
          '401': { description: 'Authentication required' },
          '403': { description: 'Complete onboarding' },
          '404': { description: 'Not found' },
          '409': { description: 'Stale revision or completed exam' },
        },
      },
    };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'Einbürgerungstest API',
      version: '1.0.0',
      description:
        'Sign in at http://localhost:3000, then obtain a fresh Clerk session token with await window.Clerk.session.getToken() in that tab’s developer console. Click Authorize and paste the token without the Bearer prefix. Start with GET /me. Session tokens expire quickly; obtain a fresh token if a request returns 401. Never enter your Clerk secret key here.',
    },
    servers: [{ url: '/api/v1' }],
    components: {
      securitySchemes: {
        clerk: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'A signed-in user’s Clerk session token. Paste only the JWT, without Bearer.',
        },
      },
    },
    paths,
  };
}
