# bb-plugin-verstak

A native [BB](https://getbb.app) plugin that keeps Verstak bridge standings alive and wakes BB threads automatically when Verstak frames arrive — without blocking agent turns or running background `watchdog-exit` shell processes inside turns.

## Why

In BB, running `node ~/.verstak-bridge/verstak-bridge.mjs watchdog-exit ...` inside a tool call leaves the turn running and locks the thread against user input and automations. Running the watcher inside the BB server via the BB Plugin SDK keeps:

- **Threads cleanly `idle`** between turns while Verstak standings stay alive.
- **Wakeups** for addressed Verstak frames (case cards, answers, `say`, `ask`, `invite`) under one head, `[verstak · <graph> · <seat> (#<role>)]`, in sections: the user's words and open questions, what is addressed to the seat, the rest as one count line.
- **Automatic lifecycle hygiene**: archiving or deleting a BB thread detaches its watcher cleanly.

## Surfaces

- **CLI**: `bb verstak attach [standing-key]`, `bb verstak detach <key|--all>`, `bb verstak list`, `bb verstak places`
- **Agent tool**: `verstak_bb_watch` (`attach`, `detach`, `list`, `places`)
- **Bundled skill**: `skills/verstak-bb/SKILL.md`
- **Config**: optional `bridgePath` via `bb plugin config verstak set bridgePath <path>` (defaults to `~/.verstak-bridge/verstak-bridge.mjs`)

## Which seat a keyless attach takes

`bb verstak attach` (and `verstak_bb_watch`) without a key takes the seat whose session runs for the calling thread: a bridge newer than 4.16.0 names it (`bb_thread_id` of a session in `verstak-bridge status --json`; `null` — the session's environment names no thread). With an older bridge the thread's own folder decides, if exactly one unbound seat is held there. Another thread's seat is never taken. When the seat is not certain, the refusal prints a ready `bb verstak attach <key>` for each candidate. Auto-attach goes by the same thread name.

## Seats of a harness that hears itself

The bridge notifies the Verstak plugin of OpenCode and the pi extension itself, so a watcher here would wake their thread a second time. Such a seat (`harness` `opencode-verstak` or `pi-verstak` in `verstak-bridge status --json`) is refused with `hears_itself`, with a key or without one, and auto-attach skips it. A seat already bound when such a harness took it is let go at start, or within 15 seconds after the bridge lists it. Frames its watcher had printed for that thread are still sent, once the thread is free: the bridge counts them delivered and will not give them to the harness. The last of them may come twice. Frames kept for another thread the seat was bound to before stay in `pending_wakes`, unsent: the log names them. This is not a hand detach: taken later by a harness without its own hearing, the seat attaches again. An OpenCode with a plain MCP entry (`opencode`) is not notified and attaches as usual.

## Beside the bridge's own BB wake

A bridge newer than 4.16.0 can wake a BB thread itself (`bb thread tell`). The bridge yields to the plugin while it listens and takes over after the watcher leaves. Auto-attach skips standings someone already listens to (`listening` in `verstak-bridge status --json`, which includes the bridge's own wake), and standings detached by hand (remembered in the plugin's database, across BB restarts; a hand detach also drops that standing's kept frames). An orchestrator launch's seat is refused (`orchestra_run`): the bridge's orchestrator wakes its thread. A bridge newer than 4.16.0 marks it (`orchestra` in that status); with an older one the plugin goes by the launch's seat name (`….run-<12 hex>`). If `status --json` does not answer, nothing attaches.

A frame the watchdog printed (whatever its exit) is already marked delivered at the bridge's door, so the plugin keeps it in its own database (`pending_wakes`, by seat and thread) until BB accepts the send — across a failed send, a BB restart or an unload: a frame may arrive twice, and is not lost while its seat stays attached to the thread. Detaching the seat drops what it had not sent. Moved to another thread, a seat leaves the old thread's frames unsent, and one printed during the move is dropped. The watcher re-arms at once. While the thread runs a turn, frames gather here instead of BB's queue, so the human's next word doesn't stand behind a pile of them; when the thread is free they go as one message, oldest first (up to 16,000 characters, the rest after that turn). The message is laid out from the frames, not glued from finished texts (`parts.ts`): the watcher asks `watchdog-exit` for the wake as parts (`VERSTAK_WATCHDOG_PARTS=1`), and the bridge's local `wake-text` command turns the gathered parts into one text — each case once, one snapshot of open cards. A bridge that does not know the variable prints text, and a failed `wake-text` is logged: the texts then go one after another. A frame printed for one thread is never sent to another the seat is attached to later. Seats of one thread take turns: the second looks at the thread only after the first one's send. A joined message BB refuses is halved until the refused frame is alone; that frame is retried by itself on a schedule capped at 5 minutes (shown as `err` in `bb verstak list`), and the others go past it, joined again.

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
bb plugin install https://github.com/verstak-ai/skills.git --plugin verstak --yes
bb plugin list                   # verstak: running
bb plugin logs verstak
bb plugin update verstak --yes   # later versions
```

`--plugin verstak` is needed: the repository is a collection (`.bb/plugins.json`), not a plugin itself. From a checkout: `bb plugin install "$PWD" --yes` in this directory.

Before 4.17.1 the plugin was called `verstak-wakeup`. BB takes the new name for another plugin, and removing the old one deletes its settings and the frames it still holds; what they announced stays in the cases. Wait until the attached threads are idle, note the seats in `bb verstak list` and a `bridgePath` you set yourself (`bb plugin config verstak-wakeup`), run `bb plugin remove verstak-wakeup`, install `verstak`, restore `bridgePath`, then run `bb verstak attach <key> --thread <thread>` for each.
