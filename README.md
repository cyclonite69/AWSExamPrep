# Meridian — AWS Exam Prep

Meridian is a browser-based study and practice exam app for AWS Cloud Practitioner (CLF-C02) and Solutions Architect – Associate (SAA-C03). It includes guided study, domain drills, review of missed questions, and timed practice exams.

## Features

- Study SAA-C03 topics by domain or use Climb for adaptive practice.
- Review foundations, missed questions, or the full SAA question pool.
- Take a 20-question mini exam or a 65-question full mock with timed sessions and weighted exam domains.
- Practice both single-answer and multi-select questions with explanations for each option.
- Open official AWS references alongside explanations, and browse curated SAA-C03 study videos from the home screen.
- Track readiness and session history, and safely export or import browser progress as JSON (imports are limited to 2 MB and validated before applying).
- Use keyboard navigation and shortcuts throughout quiz sessions, with accessible answer controls and timed-exam status.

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
