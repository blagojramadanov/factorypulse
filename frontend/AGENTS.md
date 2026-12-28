# AGENTS.md – frontend

Next.js dashboard (App Router) on port 3000. The browser loads all data itself: REST for the
start state, Socket.IO for live changes. The UI is German.

## Commands (run inside `frontend/`)

| Task | Command |
|---|---|
| Install | `npm ci` |
| Dev server | `npm run dev` |
| Build | `npm run build` |
| Start the build | `npm start` |
| Typecheck | `npm run typecheck` (runs `next typegen` first) |
| Lint | `npm run lint` |
| Tests | `npm test` |
| Format | `npm run format` |

`NEXT_PUBLIC_BACKEND_URL` (in `.env.local`) is built into the code: restart or rebuild after a change.

## Folder structure

- `src/app/` – Next.js routes and layout. Server components that only render the frame.
- `src/components/<feature>/` – `dashboard/` (header, headline, messages), `hall/` (production
  hall, one file per machine in `hall/machines/`), `machine-detail/` (selected machine), `charts/`
  and `alarms/`.
- `src/components/` – `Dashboard`, small shared parts (`StatusDot`, `PeriodSelect`,
  `ConnectionStatus`) and the hooks for loading data. The hooks move to `hooks/` later (see
  docs/COMPONENTS.md).
- `src/components/ui/` – reusable parts without own data: button, fields, pagination, disclosure.
- `src/hooks/` – newer React hooks: animation of the hall, check for current data, loading on demand
  (`use-loaded.ts`), filters and page of the alarm list.
- `src/lib/` – pure functions without React (API calls, formatting, merging live data, chart
  data). New logic goes here first, so it can be tested.
  Also `types.ts` (copy of the backend responses) and `load-state.ts` (states while loading).
  Moving the types to `src/types/` is planned (docs/TYPES.md).
- `test/` – Vitest tests for `src/lib/` only.

## Conventions

- One component per file, one job per component. Split a component when it does two things or
  grows beyond about 150 lines. Props get a named `…Props` interface.
- Only `Dashboard` has `'use client'`; everything below it is a client component already.
- UI follows [docs/DESIGN.md](../docs/DESIGN.md). Write Tailwind class names out in full (no
  string building), because Tailwind only finds complete class names.
- Show every state as text **and** colour. Numbers always have one decimal place (`62,3 °C`).
- Filters and pages live in the URL (`lib/alarm-filters.ts`), not in a second state.
- A new external address (API, font, image) must be added to the CSP in `lib/security-headers.ts`.
- A failed reload never replaces data that is already shown; the status line shows the problem.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
