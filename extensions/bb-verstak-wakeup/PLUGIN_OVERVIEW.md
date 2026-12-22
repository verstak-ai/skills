Deliver live Verstak bridge frames directly into BB agent threads without blocking agent turns or running background shell watchers.

## What you get

- **Zero-lock live wakeups** inside the BB server: incoming Verstak case cards, channel mentions, and heartbeats wake the attached BB thread immediately without occupying `run_command` or locking the turn.
- **CLI commands** (`bb verstak attach`, `bb verstak detach`, `bb verstak list`, `bb verstak places`) to attach/detach any BB thread to an Verstak standing (`realm`, `karta`, `standing_key`).
- **Native delivery** through the BB Plugin SDK, keeping standings alive cleanly across idle turns.

## How it works

The plugin watches the local `verstak-bridge` spool/watchdog stream on the host machine and dispatches arriving Verstak frames straight to the attached BB thread. Nothing leaves the machine beyond the existing local `verstak-bridge` connection.

## For agents

Use the bundled skill (`skills/`) or call `bb verstak attach` after taking standing via `verstak_stand` — never run `verstak-bridge.mjs watchdog-exit` inside a tool shell call.
