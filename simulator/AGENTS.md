# AGENTS.md – simulator

Simulates five machines and sends one reading per machine every second to
`POST /api/telemetry` of the backend. There is no build step: Node.js runs the `.ts` files
directly (type stripping).

## Commands (run inside `simulator/`)

| Task | Command |
|---|---|
| Install | `npm ci` |
| Run and send to the backend | `npm start` |
| Run without sending (prints a table) | `npm run dry-run` |
| Typecheck | `npm run typecheck` |

There is no build and no separate dev command: `npm start` is the dev command.

## Folder structure

- `src/config.ts` – the five machines and reading of the environment variables.
  IDs, names, ideal rates and temperature limits must match `backend/database/seed.sql`.
- `src/machine.ts` – one simulated machine: phases (running, idle, error, overheating) and the
  temperature model.
- `src/index.ts` – the one-second loop, sending, and `--dry-run`.

## Conventions

- Only use TypeScript syntax that Node.js can strip without compiling (no `enum`, no
  `namespace`, no constructor parameter properties). Imports use the `.ts` extension.
- Failed requests are not sent again: after a timeout the simulator cannot know whether the
  backend already counted the parts, so a resend could count them twice.
- Keep it free of runtime dependencies. On Render only the backend is installed with `npm ci`.
- The shape of `Reading` must match `ReadingDto` in `backend/src/telemetry/telemetry.dto.ts`.
