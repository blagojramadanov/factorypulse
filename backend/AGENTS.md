# AGENTS.md – backend

NestJS API: receives telemetry, saves minute values, raises and escalates alarms, calculates
OEE and sends live data over Socket.IO. Runs on port 3001.

## Commands (run inside `backend/`)

| Task | Command |
|---|---|
| Install | `npm ci` |
| Dev server (watch) | `npm run start:dev` |
| Build | `npm run build` |
| Start the build | `npm run start:prod` |
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Tests | `npm test` |
| Format | `npm run format` |

On Windows: if every test file fails with `reading 'config'`, the folder was opened as `c:\…`
with a small `c`. Run `cd C:\…\factorypulse\backend` (capital `C:`) first.

## Folder structure

- `src/<module>/` – one NestJS module per topic (`alarms`, `health`, `live`, `machines`, `oee`,
  `telemetry`): `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.entity.ts`, `*.dto.ts`.
- Pure rules without NestJS or database code sit next to their module: `alarm-rules.ts`,
  `calculate-oee.ts`, `minute-summary.ts`. New rules go into such a file and get a test.
- Types of API responses and Socket.IO events (what the frontend receives) are in the service or
  controller of their module. Moving them to `src/types/` is planned (docs/AUDIT.md, I4).
- `src/config/` – `env.ts` (checks all settings at startup), database options, origin check,
  `setup-app.ts` (HTTP settings shared by `main.ts` and the tests), `page.ts` (lists with pages).
- `src/rate-limit/` – limit of requests per visitor for all REST endpoints.
- `database/` – `schema.sql`, `seed.sql`, `migrations/`. A schema change is a new numbered
  migration file, and needs approval first.
- `test/` – Vitest, one file per module (`*.spec.ts`).

## Conventions

- Tables come only from SQL files; TypeORM never changes them (`synchronize: false`).
- A new setting is added to the `Env` type and `validateEnv()` in `src/config/env.ts` and to
  `.env.example` with a placeholder. Error messages name the setting, never its value.
- A list that can grow is returned as `Page<T>` with `PageQueryDto` (at most 50 entries). Live events
  never contain a list that grows. Reading alarms: `alarm-queries.service.ts`, changing: `alarms.service.ts`.
- User input goes into a query only as a parameter (`:name`), never into the SQL text.
- An endpoint that changes data and is used by the dashboard needs `OriginGuard` and a strict `@Throttle`.
- Timestamps come from the server (`new Date()` on arrival), never from the sender.
- Changes that belong together (an alarm and its event) are saved in one transaction; live
  events are sent only after the commit.
- When the type of a response changes, update `frontend/src/lib/types.ts` in the same change.
- Imports use the `.js` extension (ES modules with `nodenext`), also for `.ts` files.
