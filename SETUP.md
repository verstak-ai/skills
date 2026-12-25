# verstak setup — reference

A reference for installing **verstak**, for an agent and a person alike. The order is one for
the whole machine: find the harnesses and show the plan (step 0) → lay the shared core once and
give each client its skill (step 1) → connect each client and check them all (step 2) → restart
(step 4) → onboard the one current folder in a new session (step 5). Go in order and report the
result of each step.

**How many clients to set up is decided by the person's request.** "Globally", "for all my
harnesses", "on my machine" — every one found, not only the one you run in; one client named —
its branch alone. Onboarding concerns the one current folder either way.

Expect approval prompts. Your harness may gate or refuse any command below — that is a
permission decision, not a broken step, and nothing in this file can override it. Asking
and waiting is part of a normal run, not a dead end; see **Troubleshooting**.

verstak is two parts:

1. **The skill** — one plain-markdown skill, `verstak` (a door and the methods it routes
   into), readable before install.
2. **verstak-bridge** — the stdio MCP bridge shipped inside that skill
   (`skills/verstak/scripts/verstak-bridge.mjs`). It is the only path to the graph
   server and publishes its `verstak_*` tools.

Sign-in is the bridge's own: OAuth through a local link it prints, or a personal token.
No harness login command and no connector button is involved.

## Quiet outside the repositories you choose

From release 3.37.0, installing verstak changes nothing in a repository you haven't chosen for it: no
invitation, the skill isn't loaded, no file is written, and nothing of that repository goes
into your personal memory. A folder is chosen by its binding `.verstak.yaml` (onboarding writes
it through the bridge's `prepare`; an older `AGENTS.md` cover is carried into it by the bridge), or by asking for verstak in it. So some repositories can run on
verstak, some on another delivery, some on your own setup — verstak for your own projects,
say, while your employer's repositories stay untouched. One limit of this release: until
the shared bridge core's per-session opt-in ships, the harness still starts the bridge
process in every session — it lists its tools and may connect to the graph.

Report the literal blocker rather than claiming an install succeeded.

**Reporting to the user:** a progress report is two things — what is done, and the one
action that is theirs (a click on the sign-in link, an approval, a restart). Everything
else on this page is routing knowledge for *you*; bring it up only when the user asks
why something failed.

## 0. Find the machine's harnesses and show the plan

**Find them.** These commands only look. macOS and Linux:

```sh
for c in claude codex opencode agy pi dsh cursor windsurf bb; do command -v "$c"; done
ls -d "$HOME/Library/Application Support/Claude" "$HOME/.cursor" "$HOME/.codeium/windsurf" "$HOME/.config/opencode" 2>/dev/null || true
```

Windows, PowerShell:

```powershell
Get-Command claude, codex, opencode, agy, pi, dsh, cursor, windsurf, bb -ErrorAction SilentlyContinue | Select-Object Name, Source
Get-Item "$env:APPDATA\Claude", "$HOME\.cursor", "$HOME\.codeium\windsurf", "$HOME\.config\opencode" -ErrorAction SilentlyContinue | Select-Object FullName
```

A directory without its program is the trace of an old installation, not a client; a windowed
program may be installed with no command in `PATH`. In doubt, ask the person. Note which agent
you run as, too: its session is the first to restart. You are inside **bb** if the environment has
`BB_THREAD_ID` or `bb status --json` names a `thread` that isn't null (on a machine with bb it answers
outside bb too); then the clients are bb itself and every provider of its
threads, not only the provider of yours.

**See what already stands** at each one found:

| Client | Check by | What it needs beyond the shared core |
|---|---|---|
| Claude Code | `claude mcp list` — `plugin:verstak:verstak` | the plugin: step 1 |
| Codex | `codex mcp list` — `verstak`, `command node` | the plugin: step 1; the hooks: step 2 |
| OpenCode | `doctor`, the OpenCode lines | nothing: the core lays its plugin |
| pi | `pi list` — `git:github.com/verstak-ai/skills` | the package: step 1 |
| Antigravity (`agy`) | `doctor`, the Antigravity lines | the bridge entry and the hook plugin: step 2 |
| dsh | its profile's `cordis.patch.yml` | the profile patch and the plugin: step 2 |
| Cursor, Windsurf, others | the client's MCP config | the bridge entry: step 2, "The bridge without a plugin" |
| Claude Desktop | `claude_desktop_config.json` | the skill and the bridge entry: steps 1 and 2 |
| bb | `bb plugin list` — `verstak … running` | the BB plugin: step 2, "Inside BB" |

`doctor` is `node ~/.verstak-bridge/verstak-bridge.mjs doctor`; no bridge home yet means no core
yet.

**The bridge is already on the machine** — its summary gives what is found and what stands for all
clients at once, with no network and no writes: `node ~/.verstak-bridge/verstak-bridge.mjs doctor
--json`; how to read it — "Check every client" at the end of step 2. Keep the output: the difference
from it shows what this run set up. A refusal `unknown argument: --json` — the bridge is older than
the summary: go by the table.

**Show the person the plan in one message and wait for one consent to the whole of it:**

- which clients were found, what already works at each and what will be added;
- what the shared core will lay — the `--plan` output of step 1;
- that the orchestrator switches itself on, and that it and the `PATH` edit can be refused now
  (`--no-orchestra`, `--no-modify-path`) — **before** the core and before the BB plugin;
- what you can't do yourself: the sign-in in a browser, the skill upload in Claude Desktop, the
  restarts.

**Three rules for the whole installation:**

- **Leave what works alone.** A client is connected — note it and go on; its version lags —
  section 3.
- **One bridge per client:** either the plugin or package, or an MCP entry written by hand, never
  both. Found a second connection — name it to the person; they remove it, or you on their word.
- **Keep others' settings.** Read a config whole and add your one entry to it; don't overwrite the
  file, don't touch others' entries and hooks. It doesn't parse as JSON — stop and say so.

A failure at one client doesn't stop the rest: name it in the outcome and go on.

What a client gets is decided by what it can do: one that runs local stdio MCP servers gets the
delivery with the bridge, by its branches in steps 1 and 2; one without them (the claude.ai web app
and the like) has only the fallback connector, with its price — step 2, "Claude Code with the
plugin"; one with neither, or a machine without Node 22+ — Troubleshooting, "The bridge cannot run
here at all".

## 1. Lay the shared core once, then the skill for each client

### The shared core — once per machine

One line lays the bridge in `~/.verstak-bridge`, the `verstak` command in your PATH, the skills,
the subagent roles and, where OpenCode is installed, its plugin. For OpenCode, Antigravity (`agy`),
DeepSeek Harness (`dsh`), Cursor, Windsurf, Claude Desktop and any other agent without a plugin of
its own this is their installation; Claude Code, Codex and pi get theirs by the branches below. The
person asked only for Claude Code, Codex or pi — its branch is enough: the bridge comes with the
plugin or package. Node 22 or newer is needed; without it the line says what to install.

**First see what would go where** — `--plan` writes nothing. macOS and Linux:

```sh
curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh -s -- --plan
```

Windows, PowerShell:

```powershell
& ([scriptblock]::Create((irm https://github.com/verstak-ai/skills/releases/latest/download/install.ps1))) --plan
```

The output is part of step 0's plan. Tell the person about the orchestrator too: it is on by default
(section 3, `BB and agents raised by themselves`) and can be refused right away — `--no-orchestra`.

The `opencode` command is there but the directory `~/.config/opencode` isn't yet — create it before
the installation (`mkdir -p ~/.config/opencode`): without it the core doesn't lay OpenCode's plugin.

**Then, with their consent, the installation.** macOS and Linux:

```sh
curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh
```

Windows, PowerShell:

```powershell
irm https://github.com/verstak-ai/skills/releases/latest/download/install.ps1 | iex
```

The person refused something — **instead of** that line, the same installation with flags; keep only
the ones needed. macOS and Linux:

```sh
curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh -s -- --no-orchestra --no-modify-path
```

Windows, PowerShell:

```powershell
& ([scriptblock]::Create((irm https://github.com/verstak-ai/skills/releases/latest/download/install.ps1))) --no-orchestra --no-modify-path
```

`--no-modify-path` leaves your shell's files alone; `--no-orchestra` refuses the orchestrator from the
start. What the line lays — "What the line lays" below. Then a **new terminal window** and `verstak
login` (a link in the browser and, where the server gives one, a code for a phone; it waits until
you are in). `PATH` left alone and the window doesn't find `verstak` → the same by the full path:
`node ~/.verstak-bridge/verstak-bridge.mjs login`; so with every `verstak …` command below.

### The skill, client by client

Walk the branch of every client in the plan. Each has its own channel; none is the main one.

**Claude Code** — the plugin. It namespaces the skill under `verstak` and brings the
bridge as its MCP server (step 2).

```sh
claude plugin marketplace add verstak-ai/skills
claude plugin install verstak@verstak-ai
```

(Inside an interactive session: `/plugin marketplace add verstak-ai/skills` then
`/plugin install verstak@verstak-ai`.)

**Codex** — the plugin. It namespaces the skill under `verstak` and brings the bridge as
its MCP server (step 2):

```sh
codex plugin marketplace add https://github.com/verstak-ai/skills
codex plugin add verstak@verstak-ai
```

The hooks, runs without a person and hearing the channel — step 2, Codex.

**Antigravity (`agy`), DeepSeek Harness (`dsh`), Cursor, Windsurf, any other agent** — the core has
already laid the skill (Codex without the plugin too): in `~/.agents/skills/verstak/`, with links
where those programs read skills (`~/.gemini/config/skills`, `~/.cursor/skills`,
`~/.codeium/windsurf/skills`). Their connection is step 2.

Codex reads `~/.agents/skills/` too, so beside its plugin the flat `verstak` shows next to
`verstak:verstak`: there the plugin is your channel. Remove the flat copy (`verstak skills remove`)
only where no other client on the machine uses it — OpenCode, Antigravity, dsh, Cursor and Windsurf
do.

**OpenCode** — the core lays everything: where `~/.config/opencode` exists, the delivery's
plugin `~/.config/opencode/plugins/verstak.js` too; the tools and the channel come with it
(step 2, OpenCode). Nothing is linked into `~/.claude/skills/`, so a Claude Code plugin on the
machine sees no second `verstak`.

**pi** — one command installs the skill and the `verstak` extension:

```sh
pi install git:github.com/verstak-ai/skills
```

The extension raises the bridge itself and registers the `verstak_*` tools; the core's line is not
needed for pi. Update: `pi update git:github.com/verstak-ai/skills`.

**Claude Desktop chat** — the user uploads `verstak.skill` from the root of the latest
release (`https://github.com/verstak-ai/skills/releases/latest` names the tag, the file is
`https://raw.githubusercontent.com/verstak-ai/skills/TAG/verstak.skill`; by hand: open the
latest release, its tag, `verstak.skill`, "Download raw file") in the app's skill settings.
The bridge is laid by the core's line — it needs a terminal, so without one of your own dictate
it — and its entry is written by hand: step 2, the Claude Desktop branch.

**bb** — its plugin comes last, once the choice about the orchestrator and `PATH` is made: step 2,
"Inside BB".

### What the line lays

- `~/.verstak-bridge` — the bridge, the record of what was installed (`install.json`,
  `skills.json`), the instructions for the agent (`SETUP.md`), the sign-in and the state;
- `~/.local/bin/verstak` — the `verstak` command (Windows: `%LOCALAPPDATA%\Programs\Verstak\bin`);
- your shell's own file, a marked block that adds that directory to PATH: `~/.zshenv`; or
  `~/.bashrc` and the bash login file (`~/.bash_profile`, `~/.bash_login`, `~/.profile`); or a
  file in `~/.config/fish/conf.d` (Windows: the user's PATH, `HKCU\Environment`);
- `~/.config/opencode/plugins/verstak.js` and `~/.config/opencode/agents` — only where OpenCode
  is installed;
- `~/.claude/agents` — the subagent roles;
- `~/.agents/skills` — the skills, with links to them in Antigravity's `~/.gemini/config/skills`,
  Cursor's `~/.cursor/skills` and Windsurf's `~/.codeium/windsurf/skills`, where those programs are
  installed.

Files of yours in those places are left alone and named. A repeat of the line writes nothing of
what already stands (`verstak install` is the same, by the bridge already home). The command
`verstak` is for you, in a new terminal window: `verstak` alone says in short what works and
what to do next; `verstak login`, `verstak status`, `verstak doctor`, `verstak update`,
`verstak skills <install|status|remove>`, `verstak orchestra <on|off|auto on|auto off|status|step>`,
`verstak install [--plan]`, `verstak uninstall [--purge]`; `verstak <command> --help` for one
command. Agents, hooks and MCP configs call the bridge by its full path, never `verstak`. With
only a harness plugin installed there is no `verstak` command: write
`node ~/.verstak-bridge/verstak-bridge.mjs` in its place.

The line takes the bridge of the latest published release and runs that file's own `install`,
which checks its bytes against the release before the first write; it never takes anything from
`main`. Once you are signed in, the orchestrator is on by default — section 3, `BB and agents raised by
themselves`.

## 2. Connect the graph server to each client

Walk the branch of every client in the plan, and end with "Check every client". The sign-in in a
browser is one per machine: once you are in through the first client, the other bridges need none.

### Claude Code with the plugin

The plugin carries an MCP entry (`.mcp.json` in the plugin root) named
**`plugin:verstak:verstak`**: not a remote server but **the bridge from the plugin
itself**, a stdio process `node …/skills/verstak/scripts/verstak-bridge.mjs` that Claude
Code raises at session start. Nothing to copy or register; a plugin update brings the new
bridge to the next session.

**Sign-in.** Until there is a grant, every `verstak_*` tool answers with an error carrying
the sign-in address (`http://127.0.0.1:PORT/login…`); the bridge also prints it on stderr
and tries to open a browser. The user opens it and signs in; the next call goes through.
The grant lands in `~/.verstak-bridge/` and the bridge refreshes it, idle too.

**First install, no grant on the machine:** the bridge may refuse the harness's connection
itself, so the session has no `verstak_*` tools to call. The same error, link included,
comes in the harness's notice that the server failed, and from a shell in
`claude mcp list`. Hand that link to the user. After they sign in, the session still holds
the failed connection: ask them to reconnect the server `plugin:verstak:verstak` in `/mcp`
(their move; `/reload-plugins` doesn't do it, a restart isn't needed). The sign: `verstak_*`
tools appear in this session.

Verify:

```sh
claude mcp list    # plugin:verstak:verstak: node …/verstak-bridge.mjs (stdio) - ✔ Connected
                   # (starts its own bridge: says the install works, not that this session has tools)
claude -p "Call verstak_me and print its result." --allowedTools "mcp__plugin_verstak_verstak__verstak_me"
```

(The tool name is the server name with each `:` turned into `_`, prefixed `mcp__`.) What
is installed and whether it works: the bridge's `doctor` subcommand, on the path
`claude mcp list` prints.

**A harness without stdio MCP servers** (the claude.ai web app and the like) cannot raise
the bridge. The fallback, for that case only, is the client's own MCP connector straight to
the server: the root `https://mcp.verstak.ai/`, OAuth fields left empty (the client finds
the authorization server itself); in claude.ai and Claude Desktop press Connect on the
Connectors tab after Install. It is a fallback because the bridge is what carries the
work: without it there is no seat and no authorship by seat, no channel or watchdog, no
self-update and no rules of the project or the person. For work, use a harness that runs local
stdio MCP servers — Claude Code, Claude Desktop, Codex, OpenCode, pi, Cursor.

### Codex

The plugin (step 1) carries an MCP entry in its manifest: **the bridge from the delivery
itself**, a stdio process `node …/skills/verstak/scripts/verstak-bridge.mjs`. `codex mcp
list` shows `verstak`, `command node`, `Auth: Unsupported` — normal: the bridge holds its
own grant in `~/.verstak-bridge/`; skip `codex mcp login`. Without a grant the session
still opens, on a new machine with the single tool `verstak_me`: its call answers with the
sign-in address (the bridge also prints it and tries to open a browser). After sign-in the
next call goes through and the other `verstak_*` tools follow; if they don't appear, open a
new Codex session. Nothing to copy or register; a plugin update brings the new bridge.

**Lifecycle hooks.** Codex gets the start word, push and merge words, the memory guard and the refusal of the blocking question tool from the bridge's daemon, by the folder's `.verstak.yaml`, once the hooks are installed into `$CODEX_HOME/hooks.json` (machine-local, never in the repository; entries of others kept):

```sh
node "$HOME/.verstak-bridge/verstak-bridge.mjs" codex-hook --install
```

Run it under the same `CODEX_HOME` the sessions use.

**The Codex app and `spawn node ENOENT`.** The app, started outside a terminal, doesn't see
the shell's `PATH`, so a `node` installed by nvm or the like isn't found. Start Codex from a
shell where `node` is found — `doctor` names the same fix. The plugin's entry takes no
absolute path.

**Switching from the manual path:** remove the old entry and the flat skill —
`codex mcp remove verstak`; the flat skill set — `verstak skills remove` (or `verstak uninstall`, which takes the bridge too). A `[mcp_servers.verstak]`
entry left in `config.toml` silently overrides the plugin's server (`codex mcp list` shows
only the manual one), so plugin updates bring no new bridge; a flat `verstak` skill sits
beside the plugin's `verstak:verstak`.

**Without the plugin**: the bridge is laid by the one line of step 1 ("The bridge without a
plugin" below); register it; `codex mcp list` and sign-in behave the same:

```sh
codex mcp add verstak -- node "$HOME/.verstak-bridge/verstak-bridge.mjs"
```

**Non-interactive runs.** `codex exec` refuses approvals by default and MCP calls need
them: they fail with `MCP tool call requires approval, but approval policy is never` — the
tools are visible and not callable. Add `--approve-for-me`: approvals go through automatic
review in the workspace-write sandbox. The flag that also removes the sandbox is for
externally isolated environments only.

**Codex hears the channel through the app-server door — optional, after the installation.** The
tools and writes work without it, and it is no part of the common installation: offer it when the
person needs a word to enter a running Codex thread by itself. The recipe is for macOS and Linux,
not tried on Windows. A seat's frame enters a running
thread only if the thread lives under a local app-server daemon. The daemon starts from a
managed Codex install (`$CODEX_HOME/packages/standalone/current/codex`). Keep `CODEX_HOME`
short — a unix socket path is limited; a home inside `~/Library/Application Support/…` is
too long, so make a short home pointing at the real one — and start the daemon:

```sh
H="$HOME/.codex"                     # the real home
mkdir -p /tmp/cxh && ln -sfn "$H/packages" /tmp/cxh/packages && ln -sfn "$H/auth.json" /tmp/cxh/auth.json
cp "$H/config.toml" /tmp/cxh/config.toml
CODEX_HOME=/tmp/cxh codex plugin marketplace add https://github.com/verstak-ai/skills
CODEX_HOME=/tmp/cxh codex plugin add verstak@verstak-ai
CODEX_HOME=/tmp/cxh codex app-server daemon start
```

The plugin goes into the short home on its own: the real home's `plugins` directory is not
linked, and with the plugin `config.toml` carries no bridge entry — skip that step and
sessions under the daemon come up without `verstak_*` tools. (Without the plugin, the
`codex mcp add` entry rides in the copied `config.toml`; the two plugin lines are not
needed.) Codex sessions started with the same `CODEX_HOME` attach to the daemon; one
started with another home has no door, and the agent cannot fix that from inside — this
is the user's move before the session starts. `node "BRIDGE" doctor` under the same
`CODEX_HOME` says whether the door is open (`codex mcp get verstak` prints the bridge's
`cwd` and `args` — with the plugin the path is relative to that `cwd`; the home copy is
`~/.verstak-bridge/verstak-bridge.mjs`).

**The thread's sandbox is the user's move too.** `watchdog-codex`, run from the agent's
shell, connects to the bridge's local socket under `~/.verstak-bridge/standings/`; Codex's
default sandbox does not let it through. Start the thread with full access, or with a
sandbox that admits `~/.verstak-bridge`. Then the watchdog lives inside one command
(`node "BRIDGE" watchdog-codex KEY & sleep 90; kill %1`) — a separate `nohup … &` is killed
with its command. Holding the seat: the `verstak` skill, its `collaborate` method. Without
the daemon, `watchdog-exit` remains.

### Antigravity (`agy`)

The skill by the core's line of step 1 (or a copy in `~/.gemini/config/skills/`), the home bridge `verstak-bridge` in `~/.gemini/config/mcp_config.json` (`mcpServers.verstak-bridge` → `node ~/.verstak-bridge/verstak-bridge.mjs`), and the global hook plugin in `~/.gemini/config/plugins/verstak-agy/`, copied from `references/agy-plugin` of the installed skill (`plugin.json`, `hooks.json`, `hook.mjs` — it hands the bridge's daemon `SessionStart`, the refusal of `ask_question` once the folder is attached, `PreInvocation`, `PostInvocation` (push and merge) and `Stop`, with a local fallback while the daemon is cold); no hook file goes into the repository. The plugin's directory is its own and touches nobody else's hooks:

```sh
mkdir -p ~/.gemini/config/plugins/verstak-agy
cp ~/.agents/skills/verstak/references/agy-plugin/* ~/.gemini/config/plugins/verstak-agy/
```

Windows, PowerShell:

```powershell
New-Item -ItemType Directory -Force "$HOME\.gemini\config\plugins\verstak-agy" | Out-Null
Copy-Item "$HOME\.agents\skills\verstak\references\agy-plugin\*" "$HOME\.gemini\config\plugins\verstak-agy\"
```

`node ~/.verstak-bridge/verstak-bridge.mjs doctor` checks all three.

### DeepSeek Harness (`dsh`)

The skill and the bridge by the core's line of step 1 (dsh reads `~/.agents/skills/`); the connection by the entries of `~/.agents/skills/verstak/references/dsh-profile.yml` in the profile's patch layer, `$DSH_HOME/profiles/<profile>/cordis.patch.yml` (without `DSH_HOME` the home is `~/.dsh`; `settings.yaml` isn't applied headless). The profiles are the directories `headless`, `web` and others that hold a `cordis.yml`; walk each one the person uses:

- `id: mcp-verstak` is already in the layer — connected, add no second one;
- otherwise add the entries at the end of the list, removing nothing. An entry with the same `id` (`tool-skill`, `agent-instructions`) already stands — start no second one: add the missing key to its `config`, and leave a value the person set;
- hearing and rituals aren't in the patch, the delivery's plugin carries them: `dsh plugin --profile <profile> add ~/.agents/skills/verstak/references/dsh-plugin`. It seats the binding's role on this session's bridge before the first request, refuses `ask_user_question` once the folder is attached, puts a case's word to the seat as the next turn, and fills `repository` on the first push; without it no case frames arrive — check your cases by `read`.

For one run, writing nothing into the profile: `dsh headless --patch <file>`. The patch carries the bridge's MCP entry — dsh clears the MCP process's environment of names with `TOKEN`, `KEY`, `SECRET` (observed), so `HOME`, `VERSTAK_BRIDGE_TOKEN` and `VERSTAK_BRIDGE_URL` go explicitly from dsh's own; the tools come as `mcp__verstak__verstak_*`, the same `verstak_*` — the skill catalogue uncut (dsh cuts descriptions at 500 characters) and `AGENTS.md` whole (cut at 64 KB).

### OpenCode

Not an `mcp` entry in the config, but **the delivery's plugin**: an `mcp` entry would
rename every tool to `ENTRY.TOOL`, and its bridge is shared across sessions, so one
session's write could leave under another's seat. `node ~/.verstak-bridge/verstak-bridge.mjs
doctor`, run from the project directory, names a stray entry; the user removes it from the
file doctor names. Two files, both laid by the one line of step 1 where `~/.config/opencode`
exists — the plugin `~/.config/opencode/plugins/verstak.js` and the bridge
`~/.verstak-bridge/verstak-bridge.mjs`; never by hand (`cp`): only `install`, `update` and
`uninstall` lay and remove them, by their own record and checked against the release.

OpenCode 2 loads file plugins from `~/.config/opencode/plugins/`. The plugin has no
imports, takes the bridge from `~/.verstak-bridge/verstak-bridge.mjs` (or
`VERSTAK_BRIDGE_PATH`) and runs it on OpenCode's own Bun — no Node needed. `verstak update`
(section 3) refreshes both; whether a file lags, `node ~/.verstak-bridge/verstak-bridge.mjs
doctor` says.

**Sign-in.** Until there is a grant, the session has the `verstak_bridge` tool, which names
the sign-in address, and every `verstak_*` tool refuses with the same address. The address
is local to the OpenCode machine; from another machine use the sign-in-by-code page if the
error offers one, or `ssh -L PORT:127.0.0.1:PORT HOST`. After sign-in the tools come up by
themselves. Every installed skill becomes a `/` palette command. The plugin keeps a
directory with a held seat loaded; turn that off with `VERSTAK_KEEPALIVE_MS=0` in the
OpenCode service's environment. Verify, after restarting the OpenCode service so it loads
the plugin:

```sh
opencode run --format json "Call the verstak_me tool and print the person's name"
```

This is a model's turn: without a configured model it answers with a provider error, not
the graph. Then check by `node ~/.verstak-bridge/verstak-bridge.mjs doctor` — the plugin and
the bridge of one build.

**Or as a package**, for a headless machine whose versions the package manager picks. Each
release carries the plugin and its bridge as one archive,
`https://github.com/verstak-ai/skills/releases/download/vX.Y.Z/verstak-opencode-X.Y.Z.tgz`
(a fixed version, never `/latest/`, no query, fragment or sign-in). Name that address in
OpenCode's plugin list (`opencode.json`), or the package's name `@verstak/opencode` once it is
published on npm:

```json
{ "plugins": ["https://github.com/verstak-ai/skills/releases/download/vX.Y.Z/verstak-opencode-X.Y.Z.tgz"] }
```

What a given OpenCode does with the address: `REALITY.md`, OpenCode package delivery.
Give the OpenCode service this environment: `VERSTAK_BRIDGE_URL` — the graph server's
address; `VERSTAK_BRIDGE_NO_UPDATE=1` — the bridge does not replace itself, the version is
the package's; `VERSTAK_BRIDGE_NO_BROWSER=1` — no sign-in page is opened; and the secret
`VERSTAK_BRIDGE_TOKEN` — a personal token (A personal token, below). The skill itself is not
in the archive: install it as in step 1, OpenCode. The plugin takes the bridge beside it, the
archive's `verstak-bridge.mjs`; leave `VERSTAK_BRIDGE_PATH` unset, as it names another bridge
first. Archives before 4.1.0 look only at `VERSTAK_BRIDGE_PATH` and the home copy.

### The bridge without a plugin

For Claude Code or Codex without the plugin, Claude Desktop, Cursor and any other harness
with stdio MCP servers. Do not reach for `mcp-remote`, and do not copy the bridge out of a
versioned install by hand: the bridge is laid by the one line of step 1 — on any machine with
a terminal, whatever the agent — and only `install`, `update` and `uninstall` lay and remove
it, by their own record and checked against the release. A bridge already home is laid again,
repaired or finished by `node ~/.verstak-bridge/verstak-bridge.mjs install`. Claude Desktop has
no terminal: run the line in a terminal of the same machine and write the entry below by hand.

**Claude Code without the plugin** (`--scope user`: the graph follows the user, not one
project):

```sh
claude mcp add --scope user verstak -- node "$HOME/.verstak-bridge/verstak-bridge.mjs"
```

**Codex without the plugin** — the command in its branch above. **Cursor** — merge into `~/.cursor/mcp.json`;
**Windsurf** — into `~/.codeium/windsurf/mcp_config.json`;
**Claude Desktop** — into `claude_desktop_config.json` (`~/Library/Application
Support/Claude/` on macOS, `%APPDATA%\Claude\` on Windows; restart the app); other
harnesses — their stdio server config:

```json
{ "mcpServers": { "verstak": { "command": "node", "args": ["/absolute/path/to/.verstak-bridge/verstak-bridge.mjs"] } } }
```

The path is absolute: `~` is not expanded there. On Windows write `C:\\Users\\NAME\\…` or
`C:/Users/NAME/…`. A windowed app does not see the shell's `PATH`: with Node under nvm and
the like, put the absolute node path in `command`. Put the entry in the harness's
**user-level** config, not the project one — the graph follows the user.

With no URL argument the bridge picks its delivery's server itself, or the address in
`~/.verstak-bridge/server` (`node ~/.verstak-bridge/verstak-bridge.mjs use URL`);
`VERSTAK_BRIDGE_URL` or a URL argument beats both. A connector to the server past the
bridge is only a browser client's fallback (section 2, `Claude Code with the plugin`). On the first call the bridge runs the OAuth
flow, keeps the grant fresh in `~/.verstak-bridge/` (idle too), and turns any upstream
failure into a visible error instead of a hang. Many agents on one machine share one grant:
one click signs in the whole machine. Needs Node 22+. Diagnosis and the decision ladder:
the `verstak` skill, its `establish-mcp` method.

A machine whose server speaks this delivery's protocol under another address or tool prefix
can change both build values in `~/.verstak-bridge/config.json` (in `VERSTAK_BRIDGE_AUTH_DIR`
when that is set): `{"server": "https://…/", "tool_prefix": "kit_"}`, either key optional.
The protocol keys (`verstak/structured`, `verstak/refusal`) stay fixed — a server of another
delivery is no target. `server` replaces the default address and stands below every source
above (argument, variable, `server` file); `tool_prefix` (lower case, ending in `_`) must be
the prefix that server's tools carry — the bridge publishes and intercepts its own tools
under it and names them so in its words; the skills keep writing `verstak_*`. `use` writes
`~/.verstak-bridge/server`, which beats config.json's `server`: delete that file to let
config.json apply. A bridge and its daemon read the file once at start: after editing it,
end the harness sessions or stop the daemon (`kill` the pid `doctor` prints under "machine
daemon"), or new bridges and the running daemon disagree on the prefix. `doctor` prints the
address, the prefix and where each came from. Bad JSON or a bad value is said on stderr and
the build value stands.

### A personal token

When there is no browser (CI, headless VMs), or sign-in does not open, does not finish,
or every call keeps returning 401. The user issues the token in the graph's web interface
and hands it to you — never invent, guess or reuse one. Give it to the bridge; everything
else stays as it was:

```sh
mkdir -p ~/.verstak-bridge && (umask 077; printf '%s\n' "$VERSTAK_TOKEN" > ~/.verstak-bridge/token)
node ~/.verstak-bridge/verstak-bridge.mjs doctor    # reports whether the server accepts the token
```

`VERSTAK_BRIDGE_TOKEN` in the bridge's environment beats the file. With a token the bridge
does no discovery, no browser and no update check, and reads a 401 as "token rejected".
Remove the token and the bridge returns to OAuth. Never put it in a committed file or a URL.

### Inside BB

The BB plugin `verstak` wakes a [BB](https://getbb.app) thread when a word, an invitation or
an answer to a card arrives. Frames that come during a turn wait and arrive as one message
once the thread is free, so a pile of them doesn't stand ahead of your own next message. The
plugin also installs the bridge itself on the machine bb runs on, where there is none.

**Before the command, settle the orchestrator and `PATH` with the person.** Where verstak isn't
on the machine of the bb server yet, the plugin installs it by itself right after it loads, with
the orchestrator and the `PATH` edit: asking after the command is too late. They refuse one or
both — first lay the shared core (step 1) on that same machine, keeping only the flags needed, and
only then the plugin:

```sh
curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh -s -- --no-orchestra --no-modify-path
```

The core of step 1 already stands — the choice was made there: the plugin doesn't reinstall it and
doesn't change the flags.

**What is set up where:**

- **the machine of the bb server, once** — the core and the BB plugin `verstak`: the bridge, the
  sign-in and the waking of threads;
- **every provider of the threads** — its own connection, steps 1 and 2: Claude Code and Codex the
  plugin, pi the package, OpenCode the plugin from the core, Antigravity the bridge entry and the
  hook plugin. The BB plugin doesn't replace it: without it that provider's threads have no
  `verstak_*` tools;
- **another machine connected to bb** — the plugin lays nothing there: the core and the providers
  are set up on that machine itself.

You need BB 0.52 or newer, Node 22 or newer and `git`:

```sh
bb plugin install https://github.com/verstak-ai/skills.git --plugin verstak --yes
bb plugin list                   # verstak … running
bb verstak status                # the bridge, Node, the seats — it reads only
bb verstak login                 # the sign-in link and, where the server gives one, a code for a phone
```

`--plugin verstak` is required: the repository is a collection (`.bb/plugins.json`), and
without a name BB refuses and lists the entries. Nothing to clone or build. A minute after
the installation `bb verstak status` names the bridge's version and Node; `bb verstak setup`
installs or finishes by hand, `bb verstak setup --plan` shows what would go where and writes
nothing. A session already open gets no `verstak_*` tools: start a new thread.

After `verstak_stand` the agent attaches its own seat (`bb verstak attach`);
`bb verstak list` shows what is attached. OpenCode (with the plugin) and pi threads take
frames themselves; the BB plugin refuses to attach them. Never run a watchdog command inside
a BB turn: it can block your next message.

Update the plugin with `bb plugin update verstak --yes`; the bridge updates itself
(section 3).

**Coming from `verstak-wakeup`** (the name before 4.17.1): BB takes the new name for another
plugin, and removing the old one deletes its settings and any frames it still holds. So:

1. Wait until the attached threads are idle, so that frames held for a running turn are sent.
2. Note the seat and thread pairs from `bb verstak list`, and `bridgePath` from
   `bb plugin config verstak-wakeup` if you changed it.
3. Run `bb plugin remove verstak-wakeup`, then install as above.
4. If you had your own `bridgePath`, run `bb plugin config verstak set bridgePath <path>`.
5. Run `bb verstak attach <seat> --thread <thread>` for each pair.
6. Ask each attached agent to reread its open cases. A frame BB had refused may be gone with
   the old plugin; the words and cards it announced are still in the case.

### Check every client

One command reads the files of all ten clients of step 0's table — it calls none of their commands
and writes nothing:

```sh
node ~/.verstak-bridge/verstak-bridge.mjs doctor --json    # the same in words: doctor, "clients of this machine"
```

A refusal `unknown argument: --json` — the bridge is older than the summary: `node
~/.verstak-bridge/verstak-bridge.mjs update`; that didn't help — walk the table of step 0 once more,
now as a check.

Each client has one entry: `state`, what was found (`parts`), what lacks (`missing`, and where —
`missing_at`: Codex and dsh may have several homes or profiles), `live` — whether the bridge's daemon
holds a session of this client now (`null` — unknown).

| `state` | What it is and what to do |
|---|---|
| `absent` | no program — it doesn't go into the outcome; the person has it but not in `PATH` — check by the table of step 0 |
| `found` | the program is there, the bridge isn't — the client's whole branch, if it is in the plan |
| `partial` | the bridge or another part lacks — the client's row below |
| `connected` | everything is recorded; `live` isn't `true` — it needs a new session, a windowed app a restart |
| `duplicate` | more than one bridge — show the person both paths from `parts`; the plugin or package stays, the entry written by hand goes |
| `unread` | the file in `reason` wasn't read — read it yourself or ask the person; don't say "not connected" |

| `id` | What lacks → where to get it |
|---|---|
| `claude-code` | `bridge`, `hooks`, `skills` — the plugin: step 1, "Claude Code" |
| `codex` | `bridge`, `skills` — the plugin: step 1, "Codex"; `hooks` — the command `codex-hook --install`: step 2, "Codex"; the home isn't `~/.codex` — the same command with `--codex-home <the path from missing_at>` |
| `opencode` | `bridge`, `hooks`, `skills` — the core's line: step 1; an `mcp` entry beside the plugin is removed: step 2, "OpenCode" |
| `antigravity` | `bridge` — the bridge entry, `hooks` — the hook plugin: step 2, "Antigravity"; `skills` — the core's line |
| `bb` | `bridge` — the BB plugin: step 2, "Inside BB"; `duplicate` — the former `verstak-wakeup` stands beside it, same place; the threads' providers have rows of their own |
| `pi` | `bridge`, `hooks`, `skills` — the package: step 1, "pi" |
| `dsh` | `bridge` — the profile's entries, `hooks` — the profile's plugin: step 2, "DeepSeek Harness"; `skills` — the core's line |
| `cursor`, `windsurf` | `bridge` — the bridge entry: step 2, "The bridge without a plugin"; `skills` — the core's line |
| `claude-desktop` | `bridge` — the bridge entry: step 2, "The bridge without a plugin"; the person uploads the skill, the summary doesn't see it: step 1 |

The sign-in is one per machine; the full `doctor` speaks of it, and of a path to the server past the
bridge.

Tell the person the outcome, a line for each client found: **worked before**, **set up now** or
**needs you** — and for what: the sign-in, a restart, the skill upload. An entry in a config doesn't
prove the client works: a tool call in its new session does (step 5). Not checked — say so.

## 3. Update

The bridge updates itself: at each start it compares its version with the home copy
`~/.verstak-bridge/verstak-bridge.mjs` — a newer self goes into the home, a newer home runs
instead; every six hours it asks this repository's releases and, if there is a newer one,
downloads the bridge, the OpenCode plugin (if installed) and this file into the home, lays the
home set of subagent role files without a model pin (`~/.claude/agents/`,
`~/.config/opencode/agents/`; alone: `node ~/.verstak-bridge/verstak-bridge.mjs prepare --roles`),
updates the flat skill set in `~/.agents/skills/` where it stands, and tells the agent with a
`DELIVERY BEHIND` line in a tool response. On demand:

```sh
verstak update      # or: node ~/.verstak-bridge/verstak-bridge.mjs update
```

Where a plugin brings the bridge (Claude Code, Codex, pi), there may be no `verstak` command
and no home copy: the path of the running bridge is printed in the `[verstak-bridge]` block of
a `verstak_stand` response; call `update` and `doctor` by it.

The harness channel updates the skill of its plugin. The flat skill set (`~/.agents/skills`,
laid by the line of step 1) is brought up by the bridge itself, whatever the harness and
however small the lag, when a seat is taken or returns: the files of the release's tag by its
`skills-manifest.json`, every skill whole at every step, retired names taken away; a skill you
changed on the machine is left as it is and named (`SKILLS UPDATED` in the seat's answer; the
answer says when no text changed and no rereading is needed). A set the harness owns, or names
held by directories this delivery did not lay, gets only the line (`SKILLS BEHIND`) and the
command — whether to rename or remove them is yours. By hand: `verstak skills install` lays the
latest release, `verstak skills status` tells what stands, `verstak skills remove` takes ours
away. A laying that broke off — the machine went off, the session ended mid-way — is finished
by the next seat or by `verstak update`; there is no lock to lift by hand.

After `update` repeat step 1 of your branch (`/plugin marketplace update verstak-ai` and
`/reload-plugins` in Claude Code; `pi update git:github.com/verstak-ai/skills`; `codex plugin
marketplace upgrade verstak-ai`, then `codex plugin remove verstak@verstak-ai` and `codex plugin
add verstak@verstak-ai`), then restart the session: a bridge of the previous build lives until
its session ends. The person can just say "update" to the agent: the `verstak` door runs this
section from the fresh copy `update` places beside the grant.

### Update and removal

**Removing** — first Verstak's plugin in the agent itself, or it brings the bridge back:
Claude Code `/plugin uninstall verstak@verstak-ai`, then `/plugin marketplace remove
verstak-ai`; Codex `codex plugin remove verstak@verstak-ai`, then `codex plugin marketplace
remove https://github.com/verstak-ai/skills`; pi `pi uninstall git:github.com/verstak-ai/skills`;
BB `bb plugin remove verstak`; a harness without a plugin — its entry for the bridge
(`claude mcp remove verstak`, `codex mcp remove verstak`, or the file it was written to). Then
the installation itself:

```sh
verstak uninstall            # or: node ~/.verstak-bridge/verstak-bridge.mjs uninstall
verstak uninstall --purge    # the whole ~/.verstak-bridge too: the sign-in, the state, anything in it
```

Everything the installation laid is taken — the bridge, the `verstak` command, the OpenCode
plugin, the roles, the skills, the marked block in your shell's file. Installed files you
changed are left and named, with `--purge` as well: remove them yourself if you don't need
them. `--purge` takes the directory `~/.verstak-bridge` whole, a file of your own put there
included and not named: move it out first. The machine's daemon is stopped when no bridge is left.

### BB and agents raised by themselves

Once you are signed in, the orchestrator is **on by default** where there is something to
raise with: the local bb app (the threads' harnesses `opencode`, `agy`, `claude`, `codex`), and
without it Claude Code, Codex and dsh launched directly. Your agents can then raise other
agents on this machine when a role of theirs is called from a case. The bridge itself writes
into your personal memory one card, `<adapter>-<machine name>`: the harness's own model, at most
three agents at once, and the careful permission mode each harness knows — under bb the
mode with confirmations where the harness has it (Claude Code and Codex, `auto`), else
accept-edits (OpenCode, Antigravity); launched directly — Claude Code with edits accepted and the rest asked, Codex and dsh writing
inside the workspace only. Such an agent may stop and wait for you. Such consent holds
only in the graphs where your own root agent is open now, and only on calls of your own
account; the seat's answer tells your agent of it once.

- To turn it off: `verstak orchestra off` — the refusal is remembered and survives an update
  and a new installation. Back on: `verstak orchestra on`.
- To let raised agents work **without confirmations**: `verstak orchestra auto on`, typed by you at
  a terminal — one step for the whole machine, every launcher and harness; back —
  `verstak orchestra auto off`. At an installation run from a terminal, the flag `--auto`; with no terminal,
  `VERSTAK_ORCHESTRA_AUTO=1` in the environment of the daemon's autostart. The price: a call of a
  role from your account runs on your machine without questions. An agent's shell is refused and
  nothing is written: an agent hands you the command and never gets round the refusal. In force from
  the next launch. A launcher's card only narrows the mode: a `permission_mode` wider than permitted
  has no effect, and `status` names it. A careful value in the card the bridge wrote itself
  (`"auto":true`) is not taken as your choice: to narrow under `auto on`, use a card of your own. A
  machine where you had switched the orchestrator on yourself and agents already ran without
  confirmations gets the permission once, as inherited.
- What `auto on` alone raises: Orca's OpenCode, pi and Antigravity outside bb have no careful mode
  to set from here, and without it a call to them is refused as `needs_orchestra_auto_on` (one
  exception: Antigravity by a card of yours with `"mode":"plan"`, which only plans). After
  it the bridge adds pi and Antigravity to its own card itself; Orca also needs a card of yours.
  `verstak orchestra status` names what is left out on this machine.
- To refuse at the installation itself: the flag `--no-orchestra` of the line of step 1; with bb,
  that line first and the plugin after it (step 2, "Inside BB"). The bb plugin has already installed
  (it does so by itself, within a minute of `bb plugin install`) — `verstak orchestra off`; its
  setting `orchestra` off (`bb plugin config verstak set orchestra false`) makes only a later
  `bb verstak setup` refuse it.
- A launcher of your own, other models, a limit of your own, Orca — the `verstak` skill's
  `establish-mcp` method, `The bridge orchestrator`, and its reference on the recipe.

## 4. Restart

Only a new session sees the skill and the connection, and it **doesn't remember** this conversation
or the request to onboard the folder. So hand the person a ready phrase and tell them: open a new
session (in bb, a new thread) of your agent **in this same folder** and paste it as the first message:

```text
Check access to Verstak, onboard this folder and show me which project it is connected to
```

Name the folder's full path. The other clients you set up need only a new session when the person
next opens them; windowed apps need a restart. They need no second onboarding: the binding lies in
the folder or in the bridge home, one for all. This is the end of what you can do here.

## 5. First session

The person pastes the phrase of section 4, or calls the `verstak` door (`/verstak:verstak` with the
Claude Code plugin) and says what they want in their own words. Given that phrase, load the
`verstak` skill and go in order: access, onboarding of the current folder, the answer which graph
and project it is connected to. The folder is already attached — don't onboard it again, show the
connection.

The agent checks the connection — `verstak_realm(action="list")` answers with
the graphs — and tells the person in plain words what now holds: the `verstak` skill's
`establish-mcp` method, `Once the graph answers`, carries those three lines, not the setup's
mechanics (blocked tools, entry names), which read as "Verstak is off".
"Connect this project to Verstak" runs onboarding's working-folder branch: one choice of graph
and mode, then `prepare --ensure` writes `.verstak.yaml` and finds or creates the folder's area
and its agent role, `AGENTS.md` untouched. Nothing does it unasked; an `AGENTS.md` is set up only
when the person asks for one.

## 6. Optional: refuse the blocking question tool outside covered repositories

Not part of the install or its report: for the person reading this page, or when they ask
about the harness's picker or question tool. In a folder attached by `.verstak.yaml`, Claude
Code's `AskUserQuestion` is refused by the plugin's hook, OpenCode's `question` by the delivered
OpenCode plugin, Codex's and pi's by the bridge's daemon through their hooks. The agent asks by an `ask` card in the
case. Outside the cover neither plugin touches the tool or the harness's permission decision. To refuse it everywhere, the
person changes their own config — offered, changed only on their word, never by the plugin or
`prepare`:

- **Claude Code** — `"AskUserQuestion"` added to `permissions.deny` in `~/.claude/settings.json`,
  every other entry kept.
- **OpenCode** — `{"action":"tool.use","resource":"question:*","effect":"deny"}` added to
  `policies` in `~/.config/opencode/opencode.json` (or `opencode.jsonc`, comments kept), every other field and policy kept.

## Troubleshooting

- **A command was refused, or is waiting on approval** → a permission decision, not an
  installation failure. Do not rephrase the command and do not switch install paths. Say
  which step you are on, the exact command, and what approving it does; then wait. On
  approval re-run it and continue.
- **No `verstak_*` tools in the session** → right after the first sign-in: the user
  reconnects `plugin:verstak:verstak` in `/mcp`. Otherwise MCP config loads at session
  start: restart the session and check again. Then `node BRIDGE doctor` from the project directory — it names
  every mismatch with its fix.
- **Every call answers with a sign-in link** → no grant yet: give the link to the user,
  repeat the call after they sign in. One link per machine, valid while any bridge listens:
  don't reload an old tab, take the fresh link from the tool's answer (whole, on Windows).
- **The grant has expired** (`doctor`: `refresh: … EXPIRED — a login is needed`) → `doctor`
  prints no link: take it from any `verstak_*` call (in OpenCode the `verstak_bridge` tool),
  or, with no tools in the session, from the harness's notice that the server failed or
  `claude mcp list`.
- **Sign-in keeps failing** → a personal token (section 2); a token already set that still
  gets 401 is wrong or expired: ask for a fresh one.
- **The bridge cannot run here at all** → name what is missing instead of "doesn't work":
  Node 22+ (`node --version`; OpenCode needs none), a harness that runs stdio MCP servers,
  a browser for sign-in or a personal token. A browser client with connectors may meanwhile
  use one straight to the server — a fallback with its price (section 2, `Claude Code with the plugin`). Once
  fixed, walk this file again.
- **An error names `verstak-bridge` and a verdict** → do what it says; quote the build from
  `node BRIDGE --version` when reporting a breakage.
- **The bridge refuses the owner's role** → the user's own seat (`karta="me"`) is taken only
  with `VERSTAK_BRIDGE_OWNER_ROLE=1` in the environment the bridge starts from, set by the
  user; an agent doesn't set it and stands in an agent role.
- **The seat was taken (close 4000)** → another holds it and the bridge yields at once.
  Taking it back — `verstak_stand` with `take=true`, only on the user's word.
- **Skill name collision on flat installs** → another pack ships a skill named `verstak`.
  Rename that directory, or use the Claude Code or Codex plugin channel, which namespaces it.
