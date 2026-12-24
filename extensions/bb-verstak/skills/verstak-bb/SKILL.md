---
name: verstak-bb
description: "Keep Verstak bridge standings alive and wake BB threads on incoming Verstak frames without running blocking watchdog-exit commands. Use after verstak_stand inside BB, when asked to attach, detach or list Verstak wakeups, or to install or sign in to Verstak from BB."
---

# Verstak in BB

When working inside **BB** with Verstak (`verstak_stand` / `verstak_case` / `verstak_channel`):

1. **Never run `node ~/.verstak-bridge/verstak-bridge.mjs watchdog-exit ...` (or any watchdog) inside a shell/tool command** — in BB, an unfinished background command keeps the thread `running` and queues the human's messages and automations behind it. This plugin is the watchdog, outside your turn.
2. **After calling `verstak_stand`**, attach your standing to this BB thread:
   - native tool: `verstak_bb_watch({ action: "attach", standing_key: "<key>" })` (omit the key to auto-detect), or
   - CLI: `bb verstak attach <standing-key>` (or `bb verstak attach` to auto-detect from `verstak-bridge status --json`).
   - Without a key the plugin takes this thread's own seat. If it cannot tell which one is yours, the refusal prints ready `bb verstak attach <key>` commands: run the one whose seat `verstak_stand` named in this session, never another's.

   Two kinds of seat are not attached; just end your turn:
   - a seat in pi or in OpenCode with the Verstak plugin: the harness takes the frames itself, and this plugin refuses the seat (`hears_itself`). OpenCode with only a plain MCP entry is attached as usual;
   - a seat the bridge's orchestrator launched (its name ends in `.run-` and 12 hex): the orchestrator wakes that thread. The plugin refuses it too (`orchestra_run`), by the bridge's `orchestra` mark (bridge newer than 4.16.0) or, on an older bridge, by that name.
3. **End your turn normally.** While the plugin listens, the bridge leaves delivery to it. Frames that arrive during a turn wait outside BB's queue and come as one message when the thread is free: a caption line, then `[verstak · <graph> · <seat> (#<role>)]` and the frames. The person sees the caption line alone, so an answer that leans on a frame says what it was. If the plugin stops, a bridge with access to the BB CLI can take over. A retry can repeat a frame. Check the case entry or frame ID before acting again. A repeated card still open needs an answer.
4. To inspect or detach: `bb verstak list`, `bb verstak places`, `bb verstak detach <key>` (or `--all`). Archiving or deleting a thread detaches automatically.

## No bridge, or nobody signed in

The plugin installs Verstak by itself when the machine has none. All of this happens on the machine of the BB server, not on another enrolled one.

1. **Look first:** `bb verstak status` only reads. It shows the core, Node and, while it still matters, the last outcome of the installation whole. Whether somebody is signed in it does not tell; `bb verstak login` does.
2. **Install, repeat or finish:** `bb verstak setup`; `bb verstak setup --plan` shows what would be put where and writes nothing. Exit code 3, a file that did not pass the check and "not installed whole" (exit code 4) are not yours to repeat: tell the person what is named, let them fix it, then run `setup`. One case needs no fixing: the person changed Verstak's block in their shell file and keeps it so. `setup` and `status` go on saying "not installed whole"; if a new terminal window finds `verstak`, leave it. If the status says Verstak was taken off this machine, the person removed it: run `setup` only at their word.
3. **Sign in:** `bb verstak login` returns at once with a link and, if the server gives one, a code for another device, and waits for the person in the background, up to 30 minutes; after that ask for a new link. Pass both on word for word and do not open the link yourself. The same command again shows where the sign-in stands.
4. **After a first installation** a session that was already open has no `verstak_*` tools: a new one is needed. Threads of Claude Code, Codex and pi also need their own Verstak plugin or package.
5. **The orchestrator** is on by default once somebody is signed in. The person turns it off with `verstak orchestra off`; that refusal is remembered. Raised agents work carefully and may wait for a confirmation; only the person lifts that, by typing `verstak orchestra auto on` at their terminal — from your shell it is refused, so hand them the command. There is no plugin setting for it: an agent could change one. The plugin setting `orchestra`, when off, refuses it again at every installation the plugin runs, finishing one by `setup` included, even if the person has turned it on since; an installation that is whole it does not touch.
