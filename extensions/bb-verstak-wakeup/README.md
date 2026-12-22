# bb-plugin-verstak-wakeup

A native [BB](https://getbb.app) plugin that keeps Verstak bridge standings alive and wakes BB threads automatically when Verstak frames arrive — without blocking agent turns or running background `watchdog-exit` shell processes inside turns.

## Why

In BB, running `node ~/.verstak-bridge/verstak-bridge.mjs watchdog-exit ...` inside a tool call leaves the turn running and locks the thread against user input and automations. Running the watcher inside the BB server via the BB Plugin SDK keeps:

- **Threads cleanly `idle`** between turns while Verstak standings stay alive.
- **Instant wakeup delivery** for addressed Verstak frames (case cards, answers, `say`, `ask`, `invite`, heartbeats) formatted as `[verstak frame · ...]`.
- **Automatic lifecycle hygiene**: archiving or deleting a BB thread detaches its watcher cleanly.

## Surfaces

- **CLI**: `bb verstak attach [standing-key]`, `bb verstak detach <key|--all>`, `bb verstak list`, `bb verstak places`
- **Agent tool**: `verstak_bb_watch` (`attach`, `detach`, `list`, `places`)
- **Bundled skill**: `skills/verstak-wakeup/SKILL.md`
- **Config**: optional `bridgePath` via `bb plugin config verstak-wakeup set bridgePath <path>` (defaults to `~/.verstak-bridge/verstak-bridge.mjs`)

## Which seat a keyless attach takes

`bb verstak attach` (and `verstak_bb_watch`) without a key takes the seat whose session runs for the calling thread: a bridge newer than 4.16.0 names it (`bb_thread_id` of a session in `verstak-bridge status --json`; `null` — the session's environment names no thread). With an older bridge the thread's own folder decides, if exactly one unbound seat is held there. Another thread's seat is never taken. When the seat is not certain, the refusal prints a ready `bb verstak attach <key>` for each candidate. A thread whose harness takes its frames itself (OpenCode, pi) is refused (`hears_itself`): there is nothing to attach. Auto-attach goes by the same thread name.

## Beside the bridge's own BB wake

A bridge newer than 4.16.0 can wake a BB thread itself (`bb thread tell`). The two never wake one frame twice: while this plugin's watcher holds the standing's door, the bridge stays silent, and it takes over only when the watcher is gone for a couple of seconds. Auto-attach skips standings someone already listens to (`listening` in `verstak-bridge status --json`, which includes the bridge's own wake), and standings detached by hand (remembered in the plugin's database, across BB restarts; a hand detach also drops that standing's kept frames). An orchestrator launch's seat is refused (`orchestra_run`): the bridge's orchestrator wakes its thread. A bridge newer than 4.16.0 marks it (`orchestra` in that status); with an older one the plugin goes by the launch's seat name (`….run-<12 hex>`). If `status --json` does not answer, nothing attaches.

A frame the watchdog printed (whatever its exit) is already marked delivered at the bridge's door, so the plugin keeps it in its own database (`pending_wakes`) until BB accepts the send — across a failed send, a BB restart or an unload: retries can repeat a frame. Kept frames belong to the original thread and are never replayed into another thread using the same seat. The watcher re-arms at once; kept frames go to BB oldest first, and one BB keeps refusing is retried on a schedule capped at 5 minutes while later frames are delivered past it.

## Development & Verification

From the repo root: `make check-bb-plugin` (`npm ci --ignore-scripts`, typecheck, tests, `bb plugin build` when `bb` is on PATH). By hand:

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
bb plugin types --check   # the SDK pin matches the running bb
bb plugin build           # dist/server.js, dist/server.meta.json
```

## Install in BB

```sh
bb plugin install "$PWD" --yes   # from this directory, after `bb plugin build`
bb plugin list                   # verstak-wakeup: running
bb plugin logs verstak-wakeup
```
