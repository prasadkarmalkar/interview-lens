# Interview Lens

Full-stack AI interview preparation app that parses a candidate's PDF resume and target job description, grounds question generation with a local-embedding `pgvector` RAG pipeline, and evaluates submitted answers with structured feedback.

## Stack

- **Frontend (`apps/web`):** Next.js 16, React 19, TypeScript, Tailwind CSS v4, Redux Toolkit, React Hook Form + Zod, Radix UI / shadcn
- **Backend (`apps/api`):** NestJS 11, TypeScript, Prisma 7, PostgreSQL (`pgvector`), Multer, `pdf-parse`
- **AI & Embeddings:** `@xenova/transformers` (local `vector(384)` chunk embeddings) + `@google/genai` (`gemini-2.5-flash` with 429 retry handling)

## Core Flow & API (`/api`)

1. `POST /api/upload` — Uploads PDF resume (`resume`) and `jobDescription`, extracts text, chunks content, stores `vector(384)` embeddings.
2. `POST /api/sessions/:sessionId/generate-questions` — Generates `TECHNICAL`, `BEHAVIORAL`, and `ROLE_SPECIFIC` questions (`EASY` / `MEDIUM` / `HARD`).
3. `GET /api/sessions/:sessionId/questions` — Fetches generated session questions.
4. `PATCH /api/sessions/:sessionId/answers` — Saves candidate answers.
5. `POST /api/sessions/:sessionId/evaluate` — Evaluates answers (`score`, `whatWentWell`, `improvements`, `sampleAnswer`).
6. `GET /api/sessions/:sessionId/results` — Returns the session report card.

## Local Setup

### Prerequisites
- Node.js, `pnpm` (`^11.9.0`), Docker

### 1. Start PostgreSQL (`pgvector`)
Configure `.env` (see `.env.example`):
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`
- `DATABASE_URL` (Docker Compose maps `pgvector/pgvector:pg16` to port `5433`)
- `GEMINI_API_KEY` (optional `PORT`, defaults to `3030`)

```bash
pnpm db:up
```

### 2. Install dependencies & run migrations
```bash
pnpm install
pnpm --filter api prisma:generate
pnpm --filter api prisma:migrate
```

### 3. Start web & API
```bash
pnpm dev
```
