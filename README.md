# NOVA Campus

NOVA Campus is an accessibility-first, conversational college-services demo for Challenge 3. It turns a short natural-language request into deterministic sample attendance information or an editable support-request preview that only produces a demo receipt after explicit confirmation.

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

- Node.js 22 or later
- npm

Install dependencies and create the local environment file:

```powershell
npm install
Copy-Item .env.example .env.local
```

Set `GEMINI_API_KEY` in `.env.local` for assistant requests. The key is used only by the server; do not add a `NEXT_PUBLIC_` prefix or commit `.env.local`.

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
- Authentication, durable idempotency, and production abuse/rate controls are not provided. Do not expose this hackathon demo as a production service.
- Browser speech recognition and speech synthesis depend on browser support and microphone permission. Text and visible responses remain available as alternatives.
- Assistant requests send the current message and, for relevant follow-ups only, one compact app-derived context summary to Gemini. Avoid entering sensitive or real student information.
- Real provider latency and reliability depend on Gemini configuration and network conditions; no performance figures are asserted here.
