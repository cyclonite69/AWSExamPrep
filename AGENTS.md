# Repository Guidelines

## Project Structure & Module Organization

This is AWS Exam Prep, a client-side AWS study app built with TanStack Start, React, and TypeScript. Exam module metadata and question ownership live in `src/data/`; shared UI lives in `src/components/`, persisted Zustand state in `src/store/`, routes in `src/routes/`, and shared helpers in `src/lib/`. Question banks are grouped by exam and domain in `src/data/questions/`; AWS references are mapped in `src/data/references.ts`. Static assets belong in `public/`, including `manifest.webmanifest` and `sw.js`. `src/routeTree.gen.ts` is generated; do not edit it by hand.

## Build, Test, and Development Commands

Run commands from the repository root:

- `npm run dev` starts the Vite development server on port 8080.
- `npm run build` creates the production build using the Vercel Nitro preset.
- `npm run preview` serves the built app locally on port 8081.
- `npm run serve:local` builds a standalone Node production server and starts it on port 3000.
- `npm test` runs Node's test runner against engine and study-store tests.
- `npm run test:e2e` runs Playwright browser smoke tests against a local Vite server.
- `npm run typecheck` runs strict TypeScript checking without emitting files.
- `npm run lint` runs ESLint across the project.
- `npm run format` formats files with Prettier.

Unit tests live in `tests/*.test.ts` and use Node's built-in test runner with a small TypeScript loader. Browser tests live in `tests/e2e/*.spec.ts` and run against `http://127.0.0.1:4179`. Local Playwright launches `/usr/bin/chromium`; CI installs Chromium with `npx playwright install --with-deps chromium`. Playwright is configured for one worker because concurrent browser startup can race client hydration. For code changes, run unit tests, UI tests, typecheck, lint, and build. Import validation must reject malformed progress without changing existing state.

## Coding Style & Naming Conventions

Use TypeScript and React function components. Follow Prettier: two-space indentation, double quotes, semicolons, trailing commas, and a 100-character print width. Use `@/*` for imports from `src/`. Use lowercase kebab-case file names (for example, `quiz-view.tsx`), PascalCase component and type names, and camelCase functions and values. Prefix intentionally unused variables or arguments with `_`. Keep browser APIs such as `localStorage` behind SSR-safe code paths. Keep study metrics and review queues scoped to the selected `ExamId`. Keep persist writes blocked until localStorage rehydration finishes. CLF-C02 questions use its four official domain IDs and do not carry SAA pillars. Timed and full CLF-C02 draws use the official domain weights. SAA-C03 questions require one of the four Well-Architected pillar tags. SCS-C02 questions use `exam` level, one of the six SCS domain IDs, and no SAA pillar. Single-answer items use four choices; multi-select items use four to six choices with matching explanations. Due review includes missed answers and correct answers whose `nextDueAt` has arrived, or that are at least one day old when `nextDueAt` is missing. Results missed and flagged review launch at most 10 questions. Every domain-scoped topic drill must have at least three questions. Saved sittings keep the latest 20 results per exam. CLF-C02 and SCS-C02 timed practice is 20 questions and must not be labeled a full mock. Their full mocks are 65 questions with official timing and domain weights, drawn from the module banks.

## Testing Guidelines

Unit tests use Node's built-in runner and `*.test.ts` names. Browser tests use Playwright and `*.spec.ts` names. Run `npm test` and `npm run test:e2e`; the CI workflow installs Chromium for the browser suite. Also run typecheck, lint, and build. The question module validates bank invariants and exam ownership with `assertBank()` at load time. Label a module as a full mock only when its question pool and exam settings support that claim. CLF-C02 and SCS-C02 full mocks use 65 questions, official timing, and official domain weights.

## Commit & Pull Request Guidelines

Recent history uses concise Conventional Commit-style subjects (for example, `ci: add GitHub Actions checks`). Keep subjects short and scoped when useful, such as `feat(study): add video resources`. Pull requests should summarize changes, list validation results, link related issues when applicable, and include screenshots for UI changes.

## Security & Configuration Tips

Study progress is stored in browser `localStorage` (`meridian-saa-c03`); imports are limited to 2 MB, confirmed before applying, and validated before applying. Rehydrated progress is sanitized with the same parsers. Export omits the active sitting, and a successful import clears it. Production builds register `/sw.js` and link `/manifest.webmanifest`. There is no backend database or authentication layer. `/quiz` without an unfinished sitting and unknown `/results/$sessionId` URLs redirect home. Outbound video and AWS reference links open in a new tab with `rel="noreferrer noopener"`; do not embed third-party players. Do not commit credentials, private configuration, generated output, or local environment files.
