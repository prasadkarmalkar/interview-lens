# InterviewLens

A mock interview app. You upload your resume and paste a job description. It works out where you match the job and where you don't, asks you 13 to 15 questions based on that, and then scores your answers out of 10 with feedback and a sample answer for each one.

## How it works

When you upload, the API pulls the text out of the resume (PDF or plain text) and cuts it into 200-word chunks that overlap by 50 words. Each chunk gets an embedding from `all-MiniLM-L6-v2`, which runs locally inside the API through `@xenova/transformers`, so there's no separate embedding service to pay for. The vectors go into Postgres using pgvector.

When questions are generated, the job description is embedded too and I pull the 5 resume chunks closest to it (cosine distance). Only those chunks are sent to Gemini, not the whole resume. Gemini first does a gap analysis (skills the job needs, your strengths, your gaps) and then writes 5 technical, 5 behavioral and 3 to 5 role-specific questions, each marked easy, medium or hard.

After you answer, all the answers are scored in a single Gemini call and saved, and the report page shows the results.

```mermaid
flowchart LR
    U[Browser] --> W[Next.js]
    W -->|/api| A[NestJS API]
    A --> DB[(Postgres + pgvector)]
    A --> E[Local embeddings]
    A --> G[Gemini]
```

A session goes through `UPLOADING`, `ANALYZING`, `GENERATING`, `READY`, `INTERVIEWING`, `EVALUATING` and finally `COMPLETED`.

## A few things I had to solve

**The model doesn't always return what you asked for.** Early on I was parsing Gemini's text with `JSON.parse` and hoping. Now each call sends a JSON schema (built from a zod schema with `z.toJSONSchema`) using Gemini's structured output, and then I validate the reply with that same zod schema anyway, because the schema doesn't stop it from giving a score of 12 or two questions too few. Bad replies get logged and rejected instead of ending up in the database. That code is in [`gemini.service.ts`](apps/api/src/gemini/gemini.service.ts) and [`questions.schemas.ts`](apps/api/src/questions/questions.schemas.ts).

**Double clicks were creating duplicate questions.** Generation used to check the session status and then do the work, so two requests close together could both get through. Now the status change itself is the lock: an `updateMany` that only matches if the status is still `ANALYZING` (or `READY` for scoring). Whichever request flips it first does the work. The other one gets a 409, and the frontend just polls until the questions show up. If the Gemini call fails, the status is put back so you can retry.

**The free tier gets busy.** Gemini returns 503 "high demand" fairly often. The API retries 429 and 5xx errors with backoff, and if the main model keeps failing it switches to a second model, which also has its own daily quota. Both model names are set in `.env`.

**The web app and the API kept drifting apart.** Request and response shapes now live in [`packages/shared`](packages/shared) as zod schemas. The API validates input with them and the frontend imports the same types. There's also a type-level check that breaks the API build if the shared enums stop matching the Prisma ones.

## Stack

- Frontend: Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui, Redux Toolkit with RTK Query, React Hook Form + zod
- Backend: NestJS 11, Prisma 7 with the `pg` adapter, Multer, pdf-parse
- Database: Postgres 16 with pgvector, running in Docker
- AI: Gemini through `@google/genai` (`gemini-3.5-flash-lite` by default), `@xenova/transformers` for embeddings

## Repo layout

```
apps/
  api/           NestJS API
    prisma/      schema and migrations
    src/
      upload/      handles the resume + job description upload
      embedding/   chunking, embeddings, similarity search
      questions/   gap analysis, questions, answers, scoring
      gemini/      Gemini client (schemas, retries, fallback model)
  web/           Next.js app
    src/app/
      page.tsx                 upload form
      session/[sessionId]/     questions, interview, results, report
packages/
  shared/        zod schemas and types shared by both apps
docker-compose.yml
```

## Running it locally

You'll need Node 24 (Prisma 7 doesn't officially support newer versions yet), pnpm 11, Docker, and a Gemini API key. You can get a free key from [Google AI Studio](https://aistudio.google.com/apikey).

Set up the three env files first. There's an example next to each one:

```bash
cp .env.example .env                   # Postgres user/password/db name, used by Docker
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

The user, password and database name in `DATABASE_URL` have to match the `POSTGRES_*` values in the root `.env`. Docker exposes the database on port 5433, not 5432, so it won't clash with a Postgres you already have running.

| Variable | Where | What it's for |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `.env` | The database Docker creates |
| `DATABASE_URL` | `apps/api/.env` | Connection string for the API |
| `GEMINI_API_KEY` | `apps/api/.env` | Your Gemini key |
| `GEMINI_MODEL` | `apps/api/.env` | Main model, defaults to `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODEL` | `apps/api/.env` | Optional, used when the main model is busy or out of quota |
| `PORT` | `apps/api/.env` | API port, defaults to 3030 |
| `NEXT_PUBLIC_API_URL` | `apps/web/.env` | Where the frontend finds the API, e.g. `http://localhost:3030/api` |

Then:

```bash
pnpm install                       # also generates the Prisma client
pnpm db:up                         # start Postgres in Docker
pnpm --filter api prisma:migrate   # create the tables
pnpm dev                           # builds packages/shared, then starts both apps
```

The web app runs on http://localhost:3000 and the API on http://localhost:3030/api (`/api/health` should return ok). The first upload is slower than the rest because it downloads the embedding model, which is about 25 MB.

Other commands I use a lot:

```bash
pnpm dev:api                          # just the API (dev:web for just the frontend)
pnpm db:logs                          # follow the Postgres logs
pnpm db:down                          # stop the database
pnpm --filter api prisma:studio       # look at the data in the browser
pnpm --filter api prisma:reset        # wipe the database and re-run migrations
```

## Tests

```bash
pnpm test        # unit tests for the API (Jest) and the web app (Vitest)
pnpm test:e2e    # API end-to-end tests: real HTTP requests against the Nest app
```

Neither needs the database, the internet or a Gemini key. The unit tests swap Prisma, the embedding model and Gemini for fakes, and the e2e tests start the real Nest app (routing, validation, upload limits) with only those three faked.

The API tests sit next to the code as `*.spec.ts`, and the e2e tests are in `apps/api/test`. In the web app they're `*.test.ts(x)` files next to the components, using React Testing Library. While working on something, `pnpm --filter api test -- --watch` or `pnpm --filter web test:watch` re-runs the tests on every save.

## API

Everything is under `/api`.

| Method | Route | |
|---|---|---|
| `POST` | `/upload` | Multipart form with `resume` (PDF or TXT, up to 5 MB) and `jobDescription` (10 to 10,000 characters). Creates a session. |
| `POST` | `/sessions/:sessionId/generate-questions` | Runs the gap analysis and writes the questions. Returns 409 if that's already running or finished. |
| `GET` | `/sessions/:sessionId/questions` | The questions for a session |
| `PATCH` | `/sessions/:sessionId/answers` | Saves answers as `[{ questionId, answerText }]` |
| `POST` | `/sessions/:sessionId/evaluate` | Scores the answered questions. 409 if scoring is already running. |
| `GET` | `/sessions/:sessionId/results` | Status, questions with scores and feedback, and the overall score |
| `GET` | `/health` | Health check |

## What's not done yet

The whole flow works locally, but there's still a fair bit to do:

- The interview page has a hydration error, and the page title is still "Create Next App"
- No user accounts yet, so you can't see past sessions
- No rate limiting, and the AI calls run inside the request instead of a background job
- No CI yet, so the tests only run when someone runs them
- Not deployed anywhere

One thing to know if you run this with a free Gemini key: Google can use what you send on the free tier to improve its products, and resumes are personal data. That's fine for trying it out with your own resume, but anything public would need the paid tier.
