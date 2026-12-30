# AWS Exam Prep

AWS Exam Prep is a browser-based study app organized into certification modules. Choose Cloud Practitioner (CLF-C02) for foundation practice or Solutions Architect – Associate (SAA-C03) for adaptive study, domain drills, missed-question review, and timed practice exams.

## Features

- Study SAA-C03 topics in 10-question domain drills or use Climb for adaptive practice.
- Practice Cloud Practitioner questions 10 at a time, review due or missed questions, or start the full-bank All SAA drill.
- Take a 20-question mini exam or a 65-question full mock with timed sessions and weighted exam domains.
- Practice both single-answer and multi-select questions with explanations for each option.
- Open official AWS references alongside explanations, and browse curated SAA-C03 study videos from the home screen.
- Track module-scoped readiness and session history, compare score trends within the same mode, revisit saved notes, and safely export or import browser progress as JSON (imports are limited to 2 MB and validated before applying).
- Use keyboard navigation and shortcuts throughout quiz sessions, with accessible answer controls and timed-exam status.

The Cloud Practitioner module has 90 foundation practice questions across all four CLF-C02 domains, including 12 multi-select questions. Practice and domain drills run in sets of up to 10, prioritizing missed, unseen, and due questions. It remains a practice bank and does not claim to provide a full timed CLF-C02 mock. The SAA-C03 module has 144 questions, a full-bank All SAA learn mode, and the 20-question mini and 65-question timed full mock modes.

## Requirements

- Node.js 24.x (see `.nvmrc`)
- npm

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:8080](http://localhost:8080). To create and preview a production build:

```bash
npm run build
npm run preview
```

To build and run a standalone Node production server locally with one command, use:

```bash
npm run serve:local
```

This uses Nitro's Node server preset and listens on port 3000. The regular `npm run build` remains configured for Vercel output.

## Checks

```bash
npm test
npm run test:e2e
npm run typecheck
npm run lint
```

Playwright browser tests need Chromium installed locally (`npx playwright install chromium`). CI installs Chromium automatically.

`npm run format` formats the project with Prettier.

## Project Layout

- `src/routes/` — TanStack Start document shell and app route.
- `src/components/` — Home, quiz, and results views.
- `src/data/` — Question types, study engine, and question bank grouped by domain.
- `src/store/` — Zustand study state and persistence.
- `tests/` — Node unit tests and Playwright browser tests for study flows.
- `public/` — Static assets.

## Data and Deployment

Study progress is stored in the browser’s `localStorage`; the app has no backend or user account. The Vite build uses Nitro’s Vercel preset. Deployment requires access to the target Vercel account and project.
