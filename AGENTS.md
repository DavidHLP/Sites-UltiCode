# Repository Guidelines

## Project Structure & Module Organization

The application and Git repository live directly in the `Sites-UltiCode/` root; run commands there. It is a TypeScript/React website using the Sites Vinext runtime.

- `app/`: page routing, layout, identity integration, and API endpoints.
- `content/`: authored pages and pinned public documentation in `upstream/`.
- `scripts/content/`: content generation, rendering, localization, and source synchronization.
- `scripts/`: installation and runtime tooling, with Vite and connector-preview integrations in subdirectories.
- `lib/`, `db/`, and `drizzle/`: shared logic, database schema, and SQL migrations.
- `public/`: authored styles, browser scripts, images, and downloadable assets.
- `tests/`: Markdown rendering and API regression tests.
- `docs/`: website architecture and maintenance documentation.

Treat `generated/` and `dist/` as generated content and deployment output; edit source content and assets instead.

## Build, Test, and Development Commands

Use Node.js 22.13 or newer and npm with the checked-in lockfile.

- `npm run install:ci`: run the project’s dependency installation helper.
- `npm run dev -- --hostname 127.0.0.1 --port 4173`: generate content and start development.
- `npm run build`: generate content and build the deployable application.
- `npm start`: preview an existing build with local Wrangler persistence.
- `npm run content:build`: regenerate content without starting the server.
- `npm test`: run the existing Node.js test suite.
- `npm run lint` and `npx tsc --noEmit`: check lint rules and types.

Follow `docs/MAINTENANCE.md` for local D1 initialization; apply migrations only when pending. Run `npm run content:build` before standalone type checking in a fresh checkout.

## Coding Style & Naming Conventions

Keep TypeScript strict mode enabled. Follow nearby formatting: generally two-space indentation, ES module imports, and semicolons; quote style varies by file. Use descriptive camelCase functions and variables, PascalCase React components, and existing framework route filenames. ESLint uses Next.js core-web-vitals and TypeScript rules; preserve vendor-specific exceptions.

## Testing Guidelines

Tests use `node:test` and `node:assert/strict` in `tests/*.test.mjs`; API tests use in-memory SQLite. Extend existing tests for meaningful rendering, authentication, ownership, validation, and failure boundaries. No numeric coverage threshold is configured. For visual changes, check phone layouts, keyboard focus, and both themes.

## Commit & Pull Request Guidelines

History uses concise English messages such as `feat: complete public UltiCode project website`. Use a task branch and describe one logical change per commit. End every commit with `Signed-off-by: DavidHLP <lysf15520112973@163.com>`.

PRs should explain the problem, resulting behavior, verification, and limitations; link relevant issues and include screenshots for visual changes.

## Security & Configuration

Preserve `.openai/hosting.json` project identity. Never commit credentials or expose enquiry records. Keep contact ownership checks and analytics consent intact. Retain documentation provenance and clearly label illustrative claims or missing evidence.

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues in `DavidHLP/Sites-UltiCode`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Triage uses the five canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repo. Read `GLOSSARY.md` and `docs/adr/` when present. See `docs/agents/domain.md`.
