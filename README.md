# Einbürgerungstest

A Next.js and NestJS application for learning the citizenship-test questions and practicing timed exams.

## Included

- Clerk login, onboarding, Bundesland selection, optional exam date, and daily targets.
- German questions with English translations directly beneath questions and answers.
- All/unanswered/incorrect/starred learning filters, saved sessions, and mobile left/next and right/previous swipes.
- 33-question, 60-minute German-only exams with server-side deadlines, autosaved answers, and translated results.
- Personal coverage, accuracy, daily practice counts, and exam history.
- A validated, repeatable import of the supplied 460-question May 2025 catalog and its 43 images.
- Separate frontend/backend Dockerfiles and a persistent PostgreSQL Compose service.

## Prerequisites

Use Node.js 24 LTS and Corepack (`corepack enable`), or Docker with Compose. The exact dependency versions are pinned in the manifests and lockfile. PostgreSQL 18 is the deployment target; PostgreSQL 16 is also suitable for the included local integration tests.

Create a Clerk application, enable your preferred sign-in methods, and obtain its publishable and secret keys. Set the application origin to `http://localhost:3000` for local development. The app supplies `/sign-in` and `/sign-up` routes and redirects authenticated users to `/dashboard`.

Run `node scripts/check-clerk.mjs` to confirm that the keys in `frontend/.env.local` are accepted and belong to the same instance. This reads only public signing-key endpoints and does not print credentials or access user records.

Clerk remains authoritative for name and email. The app stores learning preferences and progress under the verified Clerk user ID. No webhook is required for initial signup.

The backend requires both `CLERK_SECRET_KEY` and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` for Clerk session authentication. Compose passes both from the root `.env`; independent backend startup also reads that file. A missing publishable key now fails startup configuration validation instead of being mistaken for an expired user session.

## Run everything with Docker

For a GitHub checkout on your VPS, first upload the private `source/` directory from your local project into the checkout's root directory. Include `questions_2025_complete.json` and its referenced images, preserving their paths. Git excludes this folder, ZIP archives, local scripts, and Markdown files other than `README.md`. The root workspace and Docker configuration files remain included so the application can build.

The backend Dockerfile copies `source/` during the build, so upload it **before** running Compose. The resulting backend image contains the private catalog; keep that image private too. The frontend's `public/images/` are included in Git and served publicly by the app.

Commands that invoke the excluded `scripts/` directory (including `pnpm assets`, `pnpm test:integration`, and the Clerk key-check helper) are local-maintenance commands and are unavailable in a GitHub-only checkout. Docker startup applies migrations and imports the uploaded catalog without those scripts.

1. Copy `.env.example` to `.env` and fill in a database password and the two Clerk keys.
2. Run `docker compose up --build` from the project root.
3. Open `http://localhost:3000` and complete onboarding.

Compose waits for PostgreSQL, applies migrations, imports the questions, and then starts the backend and frontend. Images are committed under `frontend/public/images`; they are included in the frontend image. The database volume survives container restarts.

The publishable Clerk key is a frontend build argument. Rebuild the frontend image when it changes. Secret keys and the backend URL are runtime configuration and are never exposed through a public Next.js environment variable. Database passwords embedded in a URL must be URL-encoded if they contain reserved characters.

Clerk redirect settings live in root `.env` for Docker and `frontend/.env.local` for independent development. Set `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`, and both `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` and `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` to `/dashboard`. Compose passes these public settings into the frontend build; after changing them, run `docker compose build einbuergerungstest-frontend` and `docker compose up -d --no-deps einbuergerungstest-frontend`. Docker does not read `frontend/.env.local`. Fallbacks apply when there is no requested return URL.

## Run the applications independently

Copy `frontend/.env.example` to `frontend/.env.local` and fill in the Clerk keys. The backend and Prisma CLI also read the root `.env` used by Compose, deriving their local database connection from its `POSTGRES_*` values. For a separate database or per-backend overrides, copy `backend/.env.example` to `backend/.env`. Process environment variables take precedence, then `backend/.env`, then the root `.env`.

```sh
pnpm install --frozen-lockfile
pnpm --filter @ein/contracts build
pnpm assets
pnpm --filter backend exec prisma generate
pnpm db:setup
```

Use an existing PostgreSQL instance, or configure the root `.env` and run `docker compose up -d postgres`. Run each application in its own terminal:

```sh
pnpm --filter backend dev
pnpm --filter frontend dev
```

The frontend listens on port 3000; the backend listens on port 3001. `pnpm dev` starts both. The browser calls the frontend's same-origin `/api/v1` forwarding route; the frontend forwards the Clerk bearer token to NestJS at `BACKEND_URL`.

Use the provided frontend start scripts and open `http://localhost:3000`. Overriding the bind address to `127.0.0.1` while browsing `localhost` can cause Clerk's internal rewrites to loop in this Next.js development setup.

For independent production processes, run `pnpm build`, then `pnpm --filter backend start` and `pnpm --filter frontend start`. A frontend build needs its intended Clerk publishable key. If Turbopack cannot open a local worker port in a restricted build environment, use `pnpm --filter frontend exec next build --webpack`.

## Swagger and Clerk authentication

Open **http://localhost:3001/docs** for interactive Swagger UI. The OpenAPI document is also available at `/api/v1/openapi.json`. Both use the shared request/response schemas. Protected operations require a Clerk user session token.

1. Sign in to the frontend at `http://localhost:3000`.
2. In that signed-in tab's browser developer console, run `await window.Clerk.session.getToken()` and copy the resulting JWT.
3. Open Swagger, click **Authorize**, and paste the JWT without the `Bearer` prefix. Do not paste your Clerk secret key.
4. Expand **GET /me**, click **Try it out**, then **Execute**. Complete onboarding in the frontend before testing learning or exam operations.

Clerk session tokens are short-lived. If Swagger returns 401, obtain a fresh token from the signed-in frontend tab and authorize again. Swagger does not persist the token across reloads. Keep the token private. The allowed frontend origins are configured in `CLERK_AUTHORIZED_PARTIES`; a token obtained on `http://localhost:3000` remains valid for Swagger's bearer requests without adding the Swagger origin.

In the application, Clerk signs the user in, the Next.js API forwarding route obtains the session token with `auth().getToken()`, and NestJS verifies it with `authenticateRequest()`. The verified `userId` controls profile and data ownership; callers cannot choose another user ID. Local profiles are created on the first authenticated request, while Clerk manages credentials, name, and email. No separate backend password login is needed.

References: [Clerk authenticated requests](https://clerk.com/docs/guides/development/making-requests), [NestJS Swagger](https://docs.nestjs.com/openapi/introduction).

## Checks

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

`pnpm test:integration` creates an isolated temporary PostgreSQL cluster, applies migrations, seeds twice, tests persistence and concurrency, and stops the cluster afterward. It requires `initdb`, `pg_ctl`, and `createdb` on PATH and an available port 55439 (override with `EIN_TEST_PORT`). It does not connect to your application database. For an already-running dedicated test database containing `ein_test` in its connection URL, run `pnpm --filter backend test:integration` with `DATABASE_URL` configured.

For browser smoke tests, start the frontend, install Chromium using `pnpm --filter frontend exec playwright install chromium`, and run `pnpm --filter frontend test:e2e`. Alternatively use an installed Chrome browser with `PLAYWRIGHT_CHANNEL=chrome`. Set `PLAYWRIGHT_BASE_URL` if using a different port. The tests cover desktop/mobile public layout and authentication redirects. Without Clerk keys, public pages still render and protected pages redirect to a sign-in-unavailable screen; no authenticated data is accessible. A complete real-account Clerk journey still needs a configured Clerk instance.

## Data and behavior

`source/questions_2025_complete.json` is the only seed input; the similarly named compatibility file is not imported again. The import checks question counts, answer indices and text, translations, state membership, and image references. Rerun `pnpm assets` after changing source images, and `pnpm --filter backend db:seed` after a catalog correction. Importing does not delete user progress. Exam items snapshot their wording and answer keys, so later imports cannot change an existing exam's score.

Learning sessions preserve a fixed question order. Changing Bundesland starts learning against the new state while preserving historical attempts and exams. The daily target counts distinct learning questions checked on the current Europe/Berlin date. Incorrect means the latest checked learning answer was wrong. Learning accuracy includes all checked learning attempts; exams have separate results.

Exams allow one active attempt per user. The backend uses per-user PostgreSQL transaction locks, revision checks, and a partial unique index to protect saves and submissions. The browser displays time relative to the server deadline. Closing the tab never pauses time. Overdue exams are finalized when accessed or included in history; late answers are rejected.

English interface text has a dictionary entry point in `frontend/lib/messages.ts`; question translations have locale-keyed storage. English is the only implemented language. Additional interface languages require translating the screen copy and extending that dictionary.

This is an independent practice application using the supplied May 2025 catalog. English translations are study aids. Current official catalog coverage has not been re-certified.

## Operations

Health endpoints are `/health` on both services. NestJS verifies Clerk tokens on every protected request and derives ownership exclusively from the token. Keep `CLERK_AUTHORIZED_PARTIES` set to the exact permitted frontend origins, comma-separated. Configure HTTPS at your deployment's ingress.

The backend serves its generated OpenAPI 3.1 document at `/api/v1/openapi.json`. Frontend TypeScript types and API documentation derive from the shared Zod schemas. Next.js pages and API handlers perform their own auth checks, following Clerk's resource-based authentication guidance.

Back up PostgreSQL using `pg_dump` against the app database and restore with `pg_restore` into an empty database. For example, with appropriate connection variables configured:

```sh
pg_dump --format=custom --file=ein-backup.dump "$DATABASE_URL"
pg_restore --dbname="$RESTORE_DATABASE_URL" --no-owner ein-backup.dump
```

Take a backup before database or catalog changes. `docker compose down` retains the database volume; deleting that volume deletes its data.

To update dependencies intentionally, install the desired stable versions, run `node scripts/pin-dependencies.mjs`, refresh the lockfile with `pnpm install`, and run the checks. The pin script rejects prereleases. Prisma CLI, client, and adapter should stay on compatible releases.
