---
name: verstak-wakeup
description: "Keep Verstak bridge standings alive and wake BB threads on incoming Verstak frames without running blocking watchdog-exit commands. Use after verstak_stand inside BB, or when asked to attach, detach or list Verstak wakeups."
---

# Verstak Wakeup in BB

When working inside **BB** with Verstak (`verstak_stand` / `verstak_case` / `verstak_channel`):

1. **Never run `node ~/.verstak-bridge/verstak-bridge.mjs watchdog-exit ...` (or any watchdog) inside a shell/tool command** — in BB, an unfinished background command keeps the thread `running` and queues the human's messages and automations behind it. This plugin is the watchdog, outside your turn.
2. **After calling `verstak_stand`**, skip attachment in OpenCode and pi, which listen themselves, and for orchestrator launches. Otherwise attach your standing to this BB thread:
   - native tool: `verstak_bb_watch({ action: "attach", standing_key: "<key>" })` (omit the key to auto-detect), or
   - CLI: `bb verstak attach <standing-key>` (or `bb verstak attach` to auto-detect from `verstak-bridge status --json`).
   - Without a key the plugin takes this thread's own seat. If it cannot tell which one is yours, the refusal prints ready `bb verstak attach <key>` commands: run the one whose seat `verstak_stand` named in this session, never another's.
   - Never on a seat the bridge's orchestrator launched (its name ends in `.run-` and 12 hex): the orchestrator wakes that thread — just end your turn. The plugin refuses it too (`orchestra_run`), by the bridge's `orchestra` mark (bridge newer than 4.16.0) or, on an older bridge, by that name.
3. **End your turn normally.** While the plugin holds the standing's door, the bridge does not wake the thread itself (`bb thread tell`): each addressed frame (card answers, `say`, `ask`, `invite`) wakes this thread once, as a message `[verstak frame · ...]` queued behind a running turn. If the plugin stops and the bridge can wake this thread itself (its `bb` CLI rides the session), the bridge takes over within a few seconds — still once.
4. To inspect or detach: `bb verstak list`, `bb verstak places`, `bb verstak detach <key>` (or `--all`). Archiving or deleting a thread detaches automatically.
