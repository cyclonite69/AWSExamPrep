# AWS Exam Prep

AWS Exam Prep is a browser-based study app organized into certification modules. Choose Cloud Practitioner (CLF-C02) for foundation practice, Solutions Architect – Associate (SAA-C03) for adaptive study and timed practice exams, or Security – Specialty (SCS-C02) for specialty security scenarios.

## Features

- Study shared topics and domains in sets of up to 10, or use Climb for adaptive SAA-C03 practice.
- Practice Cloud Practitioner and Security Specialty questions 10 at a time, review due or missed questions in short sets, or start the full-bank All SAA drill.
- Take a 20-question mini exam or a 65-question full mock with timed sessions and weighted exam domains. Cloud Practitioner and Security Specialty offer 20-question timed practice and 65-question study mocks drawn from their banks.
- Review every question from a completed sitting, including correct answers, saved notes, and filters for missed and flagged items. Missed and flagged review sittings launch at most 10 questions at a time. Starting another timed sitting from results asks for confirmation before the clock begins.
- Practice both single-answer and multi-select questions with explanations for each option.
- Open official AWS references alongside explanations, and browse curated SAA-C03 study videos from the home screen.
- Track module-scoped readiness and session history, compare score trends for a chosen mode or domain, revisit saved notes, and safely export or import browser progress as JSON (imports are limited to 2 MB, confirmed before applying, and validated).
- Use keyboard navigation and shortcuts throughout quiz sessions, with accessible answer controls, timed-exam status, and shortcut help on small screens.
- Install the app and keep studying offline after the first production load.
- Resume an unfinished sitting from home, labeled with the exam code and mode. Sittings live at `/quiz`, and saved results live at `/results/<sessionId>`.

The Cloud Practitioner module has 153 foundation practice questions across all four CLF-C02 domains, with 36 / 45 / 54 / 18 questions in Cloud Concepts, Security and Compliance, Cloud Technology and Services, and Billing, including 18 multi-select questions. Timed practice and full mocks still draw by the official 24% / 30% / 34% / 12% domain weights. Practice and domain drills run in sets of up to 10, prioritizing missed, unseen, and due questions. Timed practice draws 20 questions in 30 minutes. A full mock draws 65 questions in 90 minutes from the 153-question bank. The SAA-C03 module has 174 questions, including 26 multi-select items, a full-bank All SAA learn mode, and the 20-question mini and 65-question timed full mock modes. Every topic drill has at least three questions. The Security Specialty module has 115 practice questions, with 24 in Infrastructure Security, 19 in Identity and Access Management, and 18 in each of the other four domains. Timed practice draws 20 questions in 50 minutes. A full mock draws 65 questions in 170 minutes from the 115-question bank. These study mocks use original questions and are not AWS exams.

Sittings with more than one question show a question map. In learn mode, Next stays locked until the current answer is checked. Due review includes questions whose latest answer was wrong, plus previously correct questions whose review date has arrived. Correct answers return after 1, 3, 7, 14, then 30 days. Domain search can launch a whole-domain drill or a matching topic drill. Reset progress asks for a second click before it erases browser data.

Timed exams keep running if you leave the tab or refresh. Starting another set while a timed exam is active asks you to confirm abandoning it. Keyboard shortcuts are ignored while a note field is focused: number keys select or toggle answers, `F` flags the current question, Enter checks or advances in learn mode, and arrow keys move between questions when Next is allowed. Focused answers also support arrows, Home, and End. Shortcut help lists those keys on every viewport.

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

Playwright browser tests start a Vite server on port 4179. Local runs launch `/usr/bin/chromium`; CI installs Playwright Chromium with `npx playwright install --with-deps chromium`.

`npm run format` formats the project with Prettier.

## Project Layout

- `src/routes/` — TanStack Start document shell plus home, quiz, and results routes.
- `src/components/` — Home, quiz, and results views.
- `src/data/` — Question types, study engine, and question bank grouped by domain.
- `src/store/` — Zustand study state and persistence.
- `tests/` — Node unit tests and Playwright browser tests for study flows.
- `public/` — Favicon, install icons, Open Graph image, web manifest, and the production service worker.

## Data and Deployment

Study progress is stored in the browser’s `localStorage` under `meridian-saa-c03`; the app has no backend or user account. Export writes completed question history, notes, streak, and up to 20 saved sittings per exam. It does not include an unfinished sitting. Import asks for confirmation, then replaces saved progress and clears any active sitting. Rejected imports leave the current state unchanged. Malformed saved progress is sanitized on load so valid records can still be restored. After a production visit, the app can be installed and reused offline.

The Vite build uses Nitro’s Vercel preset. Deployment requires access to the target Vercel account and project.
