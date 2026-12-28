# AGENTS.md – FactoryPulse

## Project overview

FactoryPulse is a small production monitoring dashboard: five simulated machines send readings
every second, the backend turns them into minute values, temperature alarms and OEE, and a web
dashboard shows everything live. It is a learning and application project for an apprenticeship
as a software developer (Fachinformatiker Anwendungsentwicklung), so every line must be easy to
understand and explain. Clear, well-commented code matters more than many features.

## Tech stack

- TypeScript everywhere, Node.js 26 or newer, ES modules, npm.
- `simulator/`: plain Node.js. `backend/`: NestJS, TypeORM, Socket.IO. `frontend/`: Next.js,
  React, Tailwind CSS, Recharts.
- PostgreSQL on Supabase. Hosting: Render (backend + simulator), Vercel (frontend).
- Vitest for tests, oxlint for linting, Prettier for formatting.

## Project structure

| Folder | What belongs there |
|---|---|
| `simulator/` | Code that generates machine readings and sends them to the backend |
| `backend/` | Everything that receives, stores or calculates data, and the REST/Socket.IO API |
| `backend/database/` | SQL schema, seed data and migrations |
| `frontend/` | Everything the user sees in the browser |
| `deploy/` | Start scripts and server configuration for hosting |
| `.github/` | CI workflow (checks for every pull request) and Dependabot |
| `docs/` | Planning and explanation documents (in German) |

Each package is independent: its own `package.json`, `node_modules` and `AGENTS.md`. There is no
shared package. Where to put new code:

- New data from machines → `simulator/` first, then the matching DTO in `backend/`.
- A calculation or rule → `backend/`, as a pure function without NestJS or database code, with a test.
- Something that is only displayed → `frontend/`. The frontend never calculates OEE or alarms itself.
- A changed API response → change the type in the backend module **and** the copy in
  `frontend/src/lib/types.ts`.

Package details (commands, folders, conventions) are in `simulator/AGENTS.md`,
`backend/AGENTS.md` and `frontend/AGENTS.md`.

## Code conventions

- Shared types are planned to move to `src/types/` of each package (docs/TYPES.md). Until then they
  stay next to their code. Avoid `any`; use `unknown` and narrow it.
- Prefer simple, readable junior-level code: clear names, short functions, no clever abstractions.
- Comments explain *why*, in English. UI texts and `docs/` are German.
- Do not change behaviour that works unless it is a bug, and say so when you fix one.

## Workflow

- Before a larger change, read the matching file in `docs/` (see below) and follow it. If the
  change makes a document wrong, update the document in the same change.
- Work on one topic at a time. Before saying a task is done, run typecheck, lint, tests and build
  in every package you touched. CI runs the same checks for every pull request.
- Keep commits small, one topic each, as Conventional Commits (`feat(frontend): …`, `fix(backend): …`,
  `docs: …`, `chore: …`).
- Never commit to `main` directly; work on a branch and merge through a pull request.

## Security

- Never read, print or commit `.env` files or any secret. Only the `.env.example` files with
  placeholders are committed.
- Settings come from environment variables. Values that start with `NEXT_PUBLIC_` are visible to
  everyone, so they must never contain secrets.
- Error messages and logs must not contain secret values.

## Boundaries

Ask first before you:

- push, open or merge pull requests, or deploy anything,
- delete or move files,
- add, remove or upgrade dependencies,
- change the database schema (`backend/database/`) or anything that deletes data.

## Docs

- [docs/PROJECT.md](docs/PROJECT.md) – what the project does and for whom
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) – data flow from simulator to dashboard
- [docs/TYPES.md](docs/TYPES.md) – every data model and its fields
- [docs/COMPONENTS.md](docs/COMPONENTS.md) – frontend components and hooks
- [docs/DESIGN.md](docs/DESIGN.md) – colours, typography, spacing, UI building blocks
- [docs/DECISIONS.md](docs/DECISIONS.md) – why each technology and hosting choice
- [docs/HANDOVER.md](docs/HANDOVER.md) – full history of design decisions, step by step
- [SECURITY.md](SECURITY.md) – protections, rate limit and known limits
- [docs/AUDIT.md](docs/AUDIT.md) – open findings of the code audit
- [docs/gesamttest.md](docs/gesamttest.md) – manual end-to-end test checklist
- [deploy/README.md](deploy/README.md) – how the live version is deployed
