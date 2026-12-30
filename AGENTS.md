# Repository Guidelines

## Project Structure & Module Organization

This is Meridian, a client-side AWS study app built with TanStack Start, React, and TypeScript. Code lives in `src/`: routes in `src/routes/`, UI in `src/components/`, question types and study logic in `src/data/`, persisted Zustand state in `src/store/`, and shared helpers in `src/lib/`. Static assets belong in `public/`. `src/routeTree.gen.ts` is generated; do not edit it by hand.

## Build, Test, and Development Commands

Run commands from the repository root:

- `npm run dev` starts the Vite development server on port 8080.
- `npm run build` creates the production build using the Vercel Nitro preset.
- `npm run preview` serves the built app locally on port 8081.
- `npm test` runs Node's test runner against engine and study-store tests.
- `npm run typecheck` runs strict TypeScript checking without emitting files.
- `npm run lint` runs ESLint across the project.
- `npm run format` formats files with Prettier.

Tests live in `tests/*.test.ts` and use Node's built-in test runner with a small TypeScript loader. For code changes, run `npm test`, typecheck, lint, and build; manually verify affected study flows in the browser.

## Coding Style & Naming Conventions

Use TypeScript and React function components. Follow Prettier: two-space indentation, double quotes, semicolons, trailing commas, and a 100-character print width. Use `@/*` for imports from `src/`. Use lowercase kebab-case file names (for example, `quiz-view.tsx`), PascalCase component and type names, and camelCase functions and values. Prefix intentionally unused variables or arguments with `_`. Keep browser APIs such as `localStorage` behind SSR-safe code paths.

## Testing Guidelines

Tests use Node's built-in runner. Name test files `*.test.ts`; run `npm test`. Validate changes with `npm run typecheck`, `npm run lint`, and `npm run build`. For question or study changes, check the relevant in-app flow. The question module validates bank invariants with `assertBank()` at load time.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout, so no repository-specific commit pattern could be confirmed. Use concise imperative commit subjects, optionally scoped (for example, `fix(quiz): preserve answer mapping`). Pull requests should summarize changes, list validation results, link related issues when applicable, and include screenshots for UI changes.

## Security & Configuration Tips

Study progress is stored in browser `localStorage`; there is no backend database or authentication layer. Do not commit credentials, private configuration, generated output, or local environment files.
