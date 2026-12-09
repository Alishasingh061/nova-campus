# NOVA Campus

NOVA Campus is an accessibility-first, conversational college-services demo for Challenge 3. It turns a short natural-language request into deterministic sample attendance information or an editable support-request preview that only produces a demo receipt after explicit confirmation.

## Natural interaction and user control

NOVA is designed around the user's intent rather than a fixed sequence of forms:

- Ask in everyday language by typing or, where supported, speaking in English (India) or Hindi.
- Review and edit speech transcripts before running a voice command or sending a chat request.
- Receive visible progress, clarification, and error feedback; assistant replies are also available as text when speech features are unavailable.
- Review and edit any support-request draft. A separate confirmation is required, and the result is always labeled as a demo receipt.

## Features

- Attendance lookup from a small, fictional local dataset.
- Short, in-memory conversation context for relevant follow-up questions. Only a clear contextual follow-up sends one compact, app-derived context summary; raw prior messages are not forwarded, and standalone requests omit context.
- Editable attendance support-request previews, cancellation, and explicit confirmation.
- Generated demo receipt IDs; no real college system is contacted or changed.
- Text and keyboard workflows, optional browser speech recognition, and optional spoken responses.
- Voice commands request microphone access, recognize English (India) or Hindi, and place the transcript in the command field for review before **Run** executes it.
- Visible notices for demo data, Gemini processing, and unavailable browser speech support.

## Technology

- Next.js App Router, React, and TypeScript
- Tailwind CSS
- Google GenAI SDK (`@google/genai`) for server-side intent classification
- Zod for request, model-output, and response validation
- Lucide React icons
- Vitest

## Requirements and setup

- Node.js 22.18+, 24.11+, or 26+
- npm

Install dependencies and create the local environment file:

```powershell
npm install
Copy-Item .env.example .env.local
```

Set `GEMINI_API_KEY` in `.env.local` for assistant requests. The key is used only by the server; do not add a `NEXT_PUBLIC_` prefix or commit `.env.local`.

Local development uses SQLite in `data/nova.db` and stores complaint attachments in `data/uploads/`. To test the managed production adapters locally, set `DATABASE_URL_POOLED` and `DATABASE_URL` to the server-only Prisma Postgres URLs, and configure `BLOB_READ_WRITE_TOKEN` or Vercel Blob OIDC.

## Vercel database and storage

Connect Prisma Postgres and a private Vercel Blob store through the Vercel Marketplace. Configure `DATABASE_URL_POOLED` for application traffic, `DATABASE_URL` for migration/import commands, `GEMINI_API_KEY`, and a strong `NOVA_SESSION_SECRET` in the Vercel project. Keep all of these server-only; never use a `NEXT_PUBLIC_` prefix. Demo seed passwords are also needed if the managed database is empty and NOVA is allowed to seed it.

To preserve an existing local database, run the direct-URL migration and import commands before sending any application request to the new database:

```powershell
npm run db:migrate:postgres
npm run db:import:postgres
```

The import requires the PostgreSQL application tables to be empty. It copies SQLite rows without modifying the local database, moves existing complaint attachments to private Blob storage, and records a source fingerprint so a repeat import is a no-op. Configure Blob access locally before importing if the SQLite database contains attachments. Do not run `npm run db:seed:postgres` before importing existing data.

## Local development

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification commands

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

## Known limitations

- Attendance records are fictional demo data, not student records.
- Confirmed support requests produce an in-memory demo receipt only; tickets are not persisted and no college service is integrated.
- The portal includes password-based authentication, but password-reset email delivery and production abuse/rate controls are not provided. Do not expose this hackathon demo as a production service.
- The portal uses SQLite and local attachment files for development. Vercel production uses Prisma Postgres and private Vercel Blob; the runtime fails clearly if `DATABASE_URL_POOLED` is not configured. A Vercel deployment still requires connecting these services, running migrations, importing or intentionally seeding the database, and verifying the deployment environment.
- Browser speech recognition and speech synthesis depend on browser support and microphone permission. Text and visible responses remain available as alternatives.
- Assistant requests send the current message and, for relevant follow-ups only, one compact app-derived context summary to Gemini. Avoid entering sensitive or real student information.
- Real provider latency and reliability depend on Gemini configuration and network conditions; no performance figures are asserted here.
