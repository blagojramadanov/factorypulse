@AGENTS.md

## Claude-specific notes

- Use plan mode for changes that touch more than one file or more than one package, and show the
  plan before editing.
- Personal notes live in `CLAUDE.local.md` (ignored by Git). Never copy its content into
  committed files, because the repository is public.
- The full decision history is in `docs/HANDOVER.md`. Read the relevant section instead of
  guessing why something was built a certain way.
- On Windows, the Bash tool runs Git Bash and the PowerShell tool runs Windows PowerShell 5.1;
  run npm scripts from inside the package folder.
