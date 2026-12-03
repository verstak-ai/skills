---
name: establish-mcp
description: "Connecting and maintaining the bridge to the graph: no verstak_* tools, or they fail on transport — not connected, an OAuth link, a dead token, silence; a first sign-in; switching instance; DELIVERY BEHIND in a reply; which bridge version is installed. Triggers: 'connect the graph', 'bring up the bridge', 'verstak tools unavailable', 'MCP won't connect', 'OAuth isn't going through', 'update the bridge'."
---

# establish-mcp — connecting and maintaining the bridge

**Use when:** the session has no `verstak_*` tools, or they fail on transport (not connected, an OAuth sign-in link, a dead token, silence); a machine's first sign-in; switching server instance; `DELIVERY BEHIND` or a `SKILLS …` line appears in a reply; asked which bridge version is installed. Triggers: "connect the graph", "bring up the bridge", "verstak tools unavailable", "MCP won't connect", "OAuth isn't going through", "sign in with a token", "PAT instead of OAuth", "connect OpenCode", "update the bridge", "turn the orchestrator on"; agents should raise themselves through the user's Orca — turning the bridge orchestrator on and checking it. **Not when** any `verstak_*` call has answered on substance, unless the task is maintenance — an update, the installed version, switching instance (`Updating`, `Server: use`), the orchestrator (`The bridge orchestrator`) — or Codex under Orca ("Codex under Orca", "Orca as a launcher", the app-server door missing): a refusal from the graph itself (no such node, no permission, a 422) is not transport, and graph tools from another delivery don't need this method.

**Grounding:** a record's author is attested by the seat that wrote it, not by a name in the text; the bridge holds that seat binding and the grant, so without it writes go out without an author. The rest of transport is product mechanics.

Installs `verstak-bridge` (the stdio bridge; OAuth or a personal token) — the only path to the graph. Connecting is done when a `verstak_me` or `verstak_orient` call has answered in the session. Maintaining a bridge that already answers goes by its own section below: an update ends only with a restart and a check of the new build — an answer from the old bridge doesn't finish it.

## What lives on the machine

The server is remote; the machine holds only this delivery and its transport, **`verstak-bridge`**: `scripts/verstak-bridge.mjs` in the `verstak` skill directory (below, BRIDGE). One file: the stdio MCP bridge, the seat watchdogs, the service subcommands (`node BRIDGE --help`). It holds the grant (refreshed while idle, one sign-in per machine) and the seat binding — only it holds the seat, the channel's hearing and authorship by seat. A connector straight to the server is a browser client's fallback, always named with its price (`When the bridge can't run`).

Plugins bring it up themselves (Claude Code as the plugin's MCP entry `verstak`, Codex as the MCP entry `verstak` of the plugin `verstak@verstak-ai`, pi as a package extension, OpenCode as the delivery's plugin); elsewhere it is a stdio entry pointing at the home copy. Finding BRIDGE, in order: the home copy `~/.verstak-bridge/verstak-bridge.mjs` (a harness-raised bridge puts it there); the path in `claude mcp list` / `codex mcp get verstak` (its `args` relative to its `cwd`); the `[verstak-bridge]` block of a `verstak_stand` response; `$SKILL_DIR/scripts/verstak-bridge.mjs`.

## First move — `doctor`

**Your own Orca as an agent launcher:** the automatic path is `The bridge orchestrator` below; the manual recipe — read `establish-mcp-orca` whole before setting it up or launching.

```sh
node ~/.verstak-bridge/verstak-bridge.mjs doctor      # or: node BRIDGE doctor
```

Changes nothing itself: every fix — a command, a frontmatter block — is printed for you to apply. Run it from the project directory: it reports the build, the server and the grant, the harness config entries, and a "subagents" section for the project's agent files. **Do what it says**: every mismatch comes with its fix command. Quote the build from its first line (`vX.Y.Z+hash`) when discussing a breakage. Its report is for you, not the person: never retell its mechanics (blocked tools, entry names, `disallowedTools`) — they read as "Verstak is off"; tell the outcome as `Once the graph answers` says.

**A Claude Code subagent file with its own `tools:` list**: doctor's block adds the satellite entry and `disallowedTools`, but not the satellite's tools to that list — add `mcp__<entry name>__*` to `tools:` yourself — the entry's key as the file carries it (`verstak-sub-<agent>` by doctor's block, a custom one kept), else the satellite bridge starts and the subagent sees no graph tool. Whether Claude Code honours that wildcard in `tools:` is unobserved: after a restart, a subagent run in which a graph read its entry keeps (`verstak_look`, or any tool its `--tools` leaves) answers is the check; it sees no graph tool → list the satellite's tools by name (`mcp__<entry name>__<tool>`).

## No bridge or no entry — install it

Per-harness steps are in `SETUP.md` — at `~/.verstak-bridge/SETUP.md` (placed by `node BRIDGE update`) or at the root of `github.com/verstak-ai/skills`. Follow it; the standard path is the plugin, then a new session. What to decide yourself:

- **Without the plugin**: copy the bridge to the stable home (never point a config inside a versioned install path) and register it as a stdio server in the harness's **user** config — the graph follows the user across repositories. Generic entry: `{ "mcpServers": { "verstak": { "command": "node", "args": ["/abs/path/.verstak-bridge/verstak-bridge.mjs"] } } }` — absolute path, `~` isn't expanded. Node 22+.
- **Claude Desktop** has no bridge file on disk and you have no shell there: dictate the `SETUP.md` steps to the user — the bridge from the latest release, never from `main` (`TAG=$(curl -fsSI https://github.com/verstak-ai/skills/releases/latest | tr -d '\r' | sed -n 's|^[Ll]ocation: .*/releases/tag/||p')`, then `curl -fsSL --create-dirs "https://raw.githubusercontent.com/verstak-ai/skills/$TAG/skills/verstak/scripts/verstak-bridge.mjs" -o ~/.verstak-bridge/verstak-bridge.mjs`; on Windows the `SETUP.md` PowerShell recipe with `curl.exe`), the `claude_desktop_config.json` entry, a restart.
- **OpenCode** takes the delivery's plugin (`scripts/opencode-plugin.js` → `~/.config/opencode/plugins/verstak.js`), never an `mcp` entry — that renames the tools and mixes sessions. It runs the bridge on OpenCode's Bun (no Node); until sign-in, the `verstak_bridge` tool names the sign-in address. `doctor` names a stray `mcp` entry → the user removes it.
- **Antigravity (agy)**: this delivery ships no setup or test of its own for it; `doctor` reports its bridge entry in `mcp_config.json`, the hooks and the skills, and the bridge's `Listen` line names its watchdog recipe — say that limit to the person rather than promise a path.
- **Codex**: `codex mcp list` showing `verstak`, `command node`, `Auth: Unsupported` is normal — the bridge holds its own grant; skip `codex mcp login`. Under `codex exec`, MCP calls are refused with `approval policy is never` until approved: the tools are visible but not callable; the sandbox-removing bypass is for externally isolated environments only. Hearing on a seat (`watchdog-codex`, run from the session's shell) needs a door the user prepares before the session (`SETUP.md`); `doctor` says whether it is open. Its exit 2 and holding it: **collaborate**, `Choosing the watchdog`. `spawn node ENOENT` in the Codex app (started outside a terminal, Node under nvm or the like): the app doesn't see the shell's `PATH`; the fix is doctor's — start Codex from a shell where `node` is found.

**Verify with a call, not the config**: restart the harness's MCP layer, call `verstak_me` or `verstak_realm(action="list")`. An answer means connected; anything less means not.

## Sign-in

**OAuth.** The first call without a grant fails with the bridge's own link, `http://127.0.0.1:PORT/login`, and the bridge tries to open a browser. Give the link to the user; repeat the call after they sign in. One link per machine, local to it, valid while any bridge listens. No browser: `VERSTAK_BRIDGE_NO_BROWSER=1` or `--no-browser`.

**By code**, if the server supports it, the same error carries a second link (`… or sign in from another device: LINK (code …, valid until … UTC …)`): give it whole with the expiry; any device works, and the bridge collects the grant. Every call returns the same code until expiry; after it, pass on the new one. The error says `no sign-in by code: …` → the sign-in server has no client for it: the operator's move, pass it on. Otherwise: `ssh -L PORT:127.0.0.1:PORT HOST` and the local link, or a token. The grant lands in `~/.verstak-bridge/` and refreshes itself.

**A personal token** — for headless machines, CI, or repeated sign-in failures. The user issues it in the graph's web interface; never invent, guess or borrow one.

```sh
mkdir -p ~/.verstak-bridge && (umask 077; printf '%s\n' "$VERSTAK_TOKEN" > ~/.verstak-bridge/token)
node ~/.verstak-bridge/verstak-bridge.mjs doctor      # reports whether the token is accepted
```

`VERSTAK_BRIDGE_TOKEN` in the bridge's environment beats the file. A token means no browser; rejected → a new one from the user into the source the error names; removed → back to OAuth. Never into a harness config or a URL.

## Server: `use`

Default: `https://mcp.verstak.ai/`. Another instance: `node ~/.verstak-bridge/verstak-bridge.mjs use URL` — written to `~/.verstak-bridge/server`, picked up by the argument-less plugin entry; `VERSTAK_BRIDGE_URL` or a URL argument beats it. Below all of them, `~/.verstak-bridge/config.json` (`{"server": URL, "tool_prefix": "kit_"}`) replaces the build's default address and tool prefix for that machine; the tools then carry that prefix instead of `verstak_`. doctor prints the address and the tool prefix, each with its source, and says when the `server` file shadows config.json's `server` (delete the file to let config.json apply). Each address keeps its own grant: a new address means a new sign-in. Never guess an instance — the user or the repo's AGENTS.md names it.

## Updating

On `mcp.verstak.ai` the bridge updates itself and reports a newer release as a `DELIVERY BEHIND` line in tool responses — pass it on. After `use URL` it checks only on demand: `node ~/.verstak-bridge/verstak-bridge.mjs update` — fresh bridge, OpenCode plugin (if installed) and `SETUP.md` into the home, plus next steps: skills update through the harness channel per `SETUP.md`; then **restart sessions** (an old bridge lives until its session ends). Installed build: `node BRIDGE --version`.

The skill set can lag the bridge on its own; the seat's answer, on taking a seat and on its return, says so in its first line:
- `SKILLS UPDATED` — the bridge brought the set up itself: reread `verstak` and the role's methods now; a set on disk is not a loaded context.
- `SKILLS BEHIND` — not updated; the line says why. Two commands are yours to run: `doctor` (`First move` — do what it says; it updates nothing by itself) and a `verstak_stand` retry. Any other command goes to the user; reread once the set is updated.
- `SKILLS DELIVERY BLOCKED` — an earlier catch-up left its writer gate unconfirmed. Never delete the gate or retry the seat to clear it; the user clears it by hand, by the recovery steps in the fresh installer `SETUP.md`, `3. Update` — pass them on.

## The bridge orchestrator — agents raised by themselves

The machine's bridge daemon raises an agent through the user's Orca on a role's invitation into a case and extinguishes it once the case empties. The live cycle (invitation → raise → join → stop) is observed in the sibling delivery's runs, not yet in this delivery's: say so when you rely on it (`REALITY.md`). It needs three things, each the user's choice:

1. **A launcher description** in their personal mind (`slice:orchestra`) — written by **minding** (`Agents raised by themselves`), or by the user with the same switch-on command carrying `--launcher <name> --model <id>` (item 3; a description of that name already there is taken as it lies). Without one the daemon raises nothing.
2. **The machine's consent** — the user's alone: `orchestra on` typed by them at a terminal, or `VERSTAK_ORCHESTRA=1` in the daemon process's environment. An agent's shell (no terminal) gives none — never get round it: don't fake a terminal, don't write to the daemon's socket, don't set the variable in a profile. `orchestra off` clears the flag and a terminal's consent; the variable's consent lives while it is in the daemon's environment.
3. **Switching on**: `node BRIDGE orchestra on --realm @owner/slug` — the boundary of their graphs by full address (the short `rN` is refused); without `--realm` the boundary is the graphs of the machine's live agents; a new graph in the boundary needs the same consent as switching on (item 2). The refusal "the machine has not admitted the orchestrator" is item 2: name the command to the user, never get round it yourself. Off — `orchestra off`; it extinguishes none it raised.

Switching on for a user without an agent: `establish-mcp-orca`, `Switching on automatic raising without an agent`. From then the daemon runs its tact itself. **Checking** — `node BRIDGE orchestra status` (the flag, the boundary, the last tact's outcome and its lines "<graph> case <id> invite N: code"); `orchestra step --dry-run` — what a tact would raise (the launch argv) or with which code it would refuse, doing nothing and not asking Orca; `orchestra step` — one tact now. What the invitation must be to raise anyone — `verstak`, `Case laws`, a role called in. The main codes and what they mean (the list is not the surface: a code not here → quote the status line to the user as printed, never guess its meaning):

- `launcher_unknown`, `harness_not_offered`, `model_not_offered` — the invitation names a launcher, harness or model the machine's descriptions don't offer: correct the invitation (`verstak`, `Case laws`, a role called in) or the description (**minding**);
- `launcher_ambiguous`, `harness_ambiguous`, `model_ambiguous` — the invitation leaves it out and more than one fits: name it in the invitation;
- `launcher_missing`, `harness_missing`, `model_missing` — nothing to take it from: no description on the machine fits, or the description offers no harness raised this way or no model for it: correct the description (**minding**);
- `human_role_not_executable`, `role_not_executable` — only an agent role is raised; a person's role, a depicted figure or a guest is refused: invite the agent role;
- `caller_not_allowed`, `caller_unknown` — the invitation was written by another account not named in the description's `callers`, or its author can't be established: only the machine bridge's own account raises; the user adds another to `callers` themselves (**minding**);
- `account_unknown` — the bridge did not recognise its own account: the tact raises nothing;
- `outside_boundary` — the invitation's graph is not in the orchestrator's boundary: the user widens it (item 3, with consent);
- `host_elsewhere` — the launcher is described for another machine: the invitation waits for its orchestrator, or correct `host` in the description;
- `harness_unsupported` — the harness isn't raised this way (only `opencode` for now);
- `no_checkout`, `ambiguous_checkout`, `checkout_absent` — the holon has no `repository` and the description names no home for the role, or Orca knows not exactly one ready local copy of the project, or the directory is missing: Orca's owner sets the project up or puts a `checkouts` map (or the role's `homes` entry) into the description; on `no_checkout` the user may instead allow a clone in the description (`clone`, `clone_root`, `allow` — **minding**);
- `cloning`, `clone_refused (…)`, `clone_failed (…)`, `clone_failed_before (…)` — the clone of a repository Orca doesn't know. `cloning`: it runs in the daemon's background (its row in `orchestra status`), and a later tact raises into the new copy. `clone_refused` — `not_allowed` (host/org not in `allow`), `repository_form` (not host/org/repo), `destination_exists` (the folder is never overwritten: the user sorts it out), `no_repository` (the holon has none). `clone_failed` — `clone_exit_N` (Orca or git refused — often a private repository the machine can't reach; a cloned folder Orca didn't take stays on disk: the user sorts it out), `clone_timeout` (no copy within the clone's window; git runs inside Orca and may still finish: a later tact then finds the copy; Orca's client giving up on its runtime, `runtime_timeout`, is no failure — the row stays `cloning` until a tact finds the copy or the window ends), `clone_unregistered` (cloned, but Orca registered no ready copy), `clone_interrupted` (the daemon went away mid-clone: check the folder), `orca_schema_unverified` (Orca doesn't declare `project setup-clone` with the flags the bridge uses), `clone_root_unwritable`. Nothing cloned is deleted; a copy found — registered by Orca or named in the description's `checkouts` — lifts the repository's row, a recorded failure included. A recorded failure — a clone that ran and failed — is said once, then `clone_failed_before (…)` until a clone field the bridge reads (`clone`, `clone_root`, `allow`) or another key of the parsed description changes: a re-save or an unread key resets nothing; a refusal, `orca_schema_unverified` and `clone_root_unwritable` are not recorded and are said on every tact until their cause goes;
- `checkout_uncovered`, `checkout_other_seat`, `checkout_cover_unresolved` — the copy has no `AGENTS.md` cover, the cover names another graph or role than the invitation (a copy the description names as the role's home may carry another role's cover, never another graph's), or its `rN` isn't in the list of graphs: a raised agent seats only by the cover, so nothing launches. The cover is read in the copy as it lies and again in the agent's own tree at the copy's local `origin/main` (below); the bridge fetches nothing, so **align**'s alignment counts once merged to `main` and pulled into that copy (`git pull` there);
- the agent's tree — each raised agent works in a detached tree the bridge lays at `origin/main`, `<repo>/.worktrees/orchestra-<id>`, locked from birth: the raised agent's terminal lives there, and Orca closes it with the tree. No agent unlocks, moves, force-removes or deletes it, even one that worked in it; the bridge frees it once the run has ended and the harness has exited, and drops a tree nothing was launched in with its row. A tree holding anything `git status --untracked-files=all --ignored` lists — a gate's `dist/` or `node_modules` too — or commits of its own is kept (`tree_dirty_retained`, `tree_commits_retained`; another `tree_*` code on a laid tree — it couldn't be verified — keeps it too): once `orchestra status` shows its run ended, the user or the agent's lead takes what it holds, then `git worktree unlock` and `git worktree remove`;
- `limit_reached` — as many launched as allowed; the invitation waits for the next tact;
- `orca_missing` — Orca isn't found on the bridge process's `PATH`: the tact launches nothing;
- `orca_schema_unverified` — Orca doesn't declare the commands and flags the bridge uses: the tact launches nothing; Orca's version is printed in the tact as a fact, not a gate;
- `tree_source_unverified`, `tree_ref_storage_unverified`, `tree_base_unverified`, `tree_parent_unverified` — no tree was laid: the copy isn't a plain git checkout at its own root (or the machine runs Windows), its refs aren't stored as files, it has no `origin/main` ref (a `master` trunk, no `origin` remote), or its `.worktrees` isn't a plain directory; nothing launched, and every tact says it again until Orca's owner fixes the copy;
- `orca_tree_unseen, retry` — Orca didn't show the freshly laid tree within its wait: nothing launched, the tree went with its row, and a later tact raises the invitation again;
- `launch_exit_N`, `launch_refused_<code>` — Orca refused the launch (the second names Orca's own code); no retry, a new invitation is needed;
- `prompt_not_submitted` — Orca started the harness but didn't confirm the brief was handed to its terminal: the run stays ambiguous and is never retried; look at the terminal in Orca;
- `no_join` — the raised agent didn't join the case within 15 minutes: the daemon extinguishes it by a stop order; a new invitation is needed;
- `no_seat (cause_unseen), terminal_closed` — no seat stood within 15 minutes: the daemon closes the terminal it opened itself; only the harness's log knows the cause. In place of `terminal_closed` may come `no_terminal_handle` (Orca returned no terminal), `terminal_close_failed_N` (closing failed) or `terminal_runtime_unknown` (Orca named no runtime at launch) — then close the terminal in Orca yourself;
- `ended, terminal_closed` — the agent was stopped in order and the daemon closed its terminal; the variants after the comma are the same, plus `terminal_runtime_changed` (Orca restarted, the handle is stale — the daemon leaves it) or `terminal_show_failed_N`; closing is tried once, and terminals of launches whose Orca runtime the registry didn't keep are left alone — close them in Orca yourself;
- `stop_ordered_elsewhere`, `stopped_elsewhere` — the raised agent was stopped on demand (a person or an agent by a stop order, `verstak_channel` or `BRIDGE stop`), not by the orchestrator: the line waits for the order or ends at once, then `ended, terminal_closed`, and the `limit` slot is free;
- "the launcher description … in mind: code" — the description is broken, or two describe one launcher: correct it by **minding**.

The manual recipe (a launcher of your own, Orca step by step) — `establish-mcp-orca`, read whole before the move.

## When the bridge can't run

**A harness without stdio MCP servers** (the claude.ai browser app and the like) can't raise the bridge — the fallback, only for such an extreme case, is the client's own MCP connector straight to the server. The person adds it in the client's settings (the steps below are the client's as last described; its own connector screen wins where it differs): the address is the root `https://mcp.verstak.ai/`; the OAuth fields stay empty — the client finds the authorization server by its metadata; an old connector is removed and added afresh, not edited. In claude.ai and Claude Desktop the server arrives unauthorized: Connect on the Connectors tab after Install. The tools answered → name the price, since the bridge is what carries these: no seat and so no attested authorship (writes carry no seat), no channel frames and no watchdog, no audible wait in a case, no self-update, no personal slice at the start. For work — the plugin with the bridge in a harness that runs stdio servers (`No bridge or no entry — install it`).

**No path at all** — neither bridge nor connector: no Node 22+ (except OpenCode), a client with neither stdio servers nor connectors, no browser for sign-in and no personal token. Tell the user plainly which is missing and what fixes it.

## Bridge errors

Every error names `verstak-bridge`, the build, the cause and a verdict: **do what it says**. "outcome unknown" after a write → re-read the target before repeating. Calls hanging with no error → the harness isn't talking to this bridge: compare `doctor` with the process the config launched. An error build older than the release → `update` and restart sessions first. Grant history: `~/.verstak-bridge/grant.log`.

What the bridge doesn't advise on its own:

- **`session recovery failed`** — the server restarted and rejected re-initialisation: reconnect the MCP server or start a new session.
- **`all candidate callback ports … are held`** — find the holder: `lsof -iTCP:PORT -sTCP:LISTEN` (Windows: `netstat -ano | findstr :PORT`). A bridge with an unfinished sign-in whose link nobody opened dies on `SIGTERM` (`pkill`); the sign-in survives and the next bridge reuses its code. If the link was opened, it waits up to five minutes for the click; only `kill -9` skips that, and the link must be reopened.
- **Every agent on the machine asks for sign-in at once** — old-build bridges are alive, skipping the shared update lock and killing the grant: `ps ax | grep -E 'verstak-bridge'` (plugin bridges carry the version in the path), then `update` and restart those sessions.
- **The browser says "the sign-in link is missing required parameters" after the password** (Windows) — an old bridge truncated the address: open the full link from the tool response, `http://127.0.0.1:PORT/login?k=…`, then `update`.

## Once the graph answers

**Tell the person what now holds**, in three short lines and their words: signed in as whom — the account `verstak_me(action="whoami")` names, not one guessed from the graph list; their memory is one across their sessions and harnesses on this account, used in a project connected to Verstak and wherever they ask for it; and this folder — under our cover it is already connected, say so; without it Verstak stays quiet here, memory included, until they ask, and saying "connect this project to Verstak" turns it on (**align**), which also moves what the harness kept in its own project memory (Claude Code's `MEMORY.md`) into theirs or the graph and freezes it there. Say how, don't offer it or do it unasked (`verstak`, `Start`). Never "mark", "cover", "align" or a tool name to them.

Transport is not the work: back to `verstak`'s `Start` — orient before answering anything (**entry**); in a repository, whether align is due is `verstak`'s Survey, never this method's word.
