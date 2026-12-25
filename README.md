# verstak-ai/skills

One agent-facing **verstak** skill for structured inquiry over a directed graph.
Start with `verstak_oracle` for knowledge and `verstak_collab` for cases, even when
the catalogue also lists other tools. Reuse the seat returned by the bridge or
take one through `verstak_stand` before writing. If a mediator fails, follow
[`direct.md`](skills/verstak/references/direct.md) for the affected part.

## Skills

| Skill | What it does |
|---|---|
| **verstak** | The method's single door: selects the relevant method and connects the agent to the graph. |

## Methods

| Method | What it does |
|---|---|
| `architect` | Hold the system's form across holons: contracts, integrity, decisions for the owner. |
| `assembly` | Discern transformations and assemble the map. |
| `assistant` | Bring the person's agenda and decisions together. |
| `autonomous` | Work on a live channel through integration. |
| `code-work` | Carry implementation work through its gates. |
| `collab` | Coordinate cases, choice cards, peer assignments and shielded channel triage through `verstak_collab`. |
| `collaborate` | Agree and hand work across boundaries. |
| `design` | Project systems from goals and risks. |
| `entry` | Orient, search and deepen in a realm. |
| `establish-mcp` | Reach the graph through the shipped stdio-to-HTTP OAuth bridge. |
| `feedback` | Record reproducible experience about the method and tools. |
| `foreman` | Chief of Staff. Plan waves, assign cases to deputies and check execution. |
| `forgetting` | Take a word of rejection or a sign of the outdated and let each part go by its kind. |
| `help` | The person asks how to do something with Verstak, or says it doesn't work: help on the spot and teach the way. |
| `inquiry` | Anchor, resolve, park or close an open question. |
| `intake` | Bring external word into the graph. |
| `integrity` | Trace a transformation's impact and dependencies. |
| `lead` | Lead a case: set work by references, accept by a run, hand over, close with evidence. |
| `minding` | Recall and record user facts in their personal graph. |
| `onboarding` | Lead a person with no working graph to working on their own, one step at a time; attach a working folder by `.verstak.yaml`. |
| `oracle` | Query and record graph knowledge, personal memory and reality rules through three-part `verstak_oracle` calls by default. |
| `product-roadmap` | Derive product directions from verified ground and GitHub issues. |
| `reality-audit` | Exercise acceptance falsifiers against the canonical deliverable. |
| `reconcile` | Compare code and graph in both directions. |
| `rules` | Record a rule for agents so that it reaches them at its stage of work; a repository trap, a new way of checking. |
| `verifier` | Check work someone else made by the ways of checking the graph holds; one verdict per claim. |
| `weaving` | Complete an existing graph's semantics. |
| `work` | Run the main agent's task, verification, post-merge closure and watch loop over `verstak_oracle` and `verstak_collab`. |
| `writing` | Write typed nodes, modes and meaningful edges. |

## Install

One line, without `npx`: on macOS or Linux
`curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh`, on Windows
`irm https://github.com/verstak-ai/skills/releases/latest/download/install.ps1 | iex`. It lays the bridge
(`~/.verstak-bridge`), the `verstak` command in your PATH, the skills and the subagent roles; then
`verstak login` signs you in and `verstak doctor` says what stands. The harness plugins (Claude Code,
Codex, pi) and BB have their own channels below.

From release 3.37.0, installed verstak stays quiet in every repository you haven't chosen: no invitation, the
skill isn't loaded, no file written, nothing of that repository in your personal memory. A
folder is chosen by its binding `.verstak.yaml` (written by onboarding through the bridge's `prepare`) or by asking for verstak
in it — your own projects on verstak, your employer's untouched. Until the shared bridge
core's per-session opt-in ships, the harness still starts the bridge process in every
session (it lists its tools and may connect). Details: [`SETUP.md`](SETUP.md).

### Hand setup to your agent

```text
Install verstak for me through my harness's own channel: in Claude Code the plugin
(`claude plugin marketplace add verstak-ai/skills`, then `claude plugin install verstak@verstak-ai`),
in Codex the plugin (`codex plugin marketplace add https://github.com/verstak-ai/skills`, then
`codex plugin add verstak@verstak-ai`), in pi `pi install git:github.com/verstak-ai/skills`, in BB the
plugin (`bb plugin install https://github.com/verstak-ai/skills.git --plugin verstak --yes`, then
`bb verstak login`), elsewhere one line — on macOS and Linux
`curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh`, on Windows
`irm https://github.com/verstak-ai/skills/releases/latest/download/install.ps1 | iex` — then `verstak login`
in a new terminal window; in Claude Desktop chat I upload `verstak.skill` from the latest release, and
the bridge is laid by the same line. Show me first what the line would put where (`| sh -s -- --plan`).
Then, in a new session, do "/verstak connect the graph" (`/verstak:verstak connect the graph` under
the Claude Code plugin).
```

The installed skill's `establish-mcp` method connects the graph on the word "/verstak
connect the graph" (`/verstak:verstak` under the Claude Code plugin). [`SETUP.md`](SETUP.md)
is the per-harness reference — read it, don't fetch it to execute. Manual paths by harness
follow.

### Claude Code plugin (recommended)

```sh
/plugin marketplace add verstak-ai/skills
/plugin install verstak@verstak-ai
```

The single skill installs under the plugin; invoke `/verstak:verstak`, or let the
agent select it in a repository carrying the cover. Third-party marketplaces do not auto-update by default:

```sh
/plugin marketplace update verstak-ai
/reload-plugins
```

Or enable auto-update in `/plugin` → **Marketplaces** → `verstak-ai`.

### Codex plugin

```sh
codex plugin marketplace add https://github.com/verstak-ai/skills
codex plugin add verstak@verstak-ai
```

The skill and the bridge arrive with the plugin (the MCP entry in its manifest); the bridge
holds its own grant, so no Codex login is needed. Coming from the manual path, first
`codex mcp remove verstak` and `verstak skills remove`: a leftover
`[mcp_servers.verstak]` entry overrides the plugin's server, and plugin updates then bring
no new bridge. Hearing a live channel needs the
app-server daemon recipe in [`SETUP.md`](SETUP.md), the Codex branch.

### BB plugin

In [BB](https://getbb.app), install verstak for the harness your threads run on, then add the
BB plugin. It installs the bridge itself on the machine where there is none, and wakes a thread
when a word or an answer for its agent arrives, without blocking your input (Node 22+):

```sh
bb plugin install https://github.com/verstak-ai/skills.git --plugin verstak --yes
bb plugin list    # verstak … running
bb verstak login  # the sign-in link and, where the server gives one, a code for a phone
```

The plugin installs right after it loads, with the orchestrator and the `PATH` edit. To refuse
either, first run the one line below with `--no-orchestra` or `--no-modify-path`, then add the plugin.

`bb verstak status` shows what stands, `bb verstak setup` installs or finishes. Updates: `bb
plugin update verstak --yes`; the bridge updates itself. Replacing the earlier
`verstak-wakeup`: [`SETUP.md`](SETUP.md), `Inside BB`.

### Without a plugin — one line

```sh
curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh
```

Windows (PowerShell): `irm https://github.com/verstak-ai/skills/releases/latest/download/install.ps1 | iex`.
This lays `verstak` flat for you — the content once in `~/.agents/skills/`, links to it where
Antigravity, Cursor and Windsurf read skills — together with the bridge, the `verstak` command
in your PATH, the subagent roles and OpenCode's plugin; Node 22 or newer is needed. The same
line with `--plan` shows what would go where and writes nothing; `verstak login` signs you in;
`verstak doctor` says what stands. What it lays, the orchestrator that switches itself on by
default, updating and removal: [`SETUP.md`](SETUP.md), step 1 and section 3. Beside the Claude
Code or Codex plugin the flat copy still shows: there the plugin is your channel. For manual
installation:

```sh
unzip verstak.skill -d ~/.claude/skills/
```

Use a local agent harness that can run the stdio bridge; the browser app cannot. There,
as a fallback only, the client's own MCP connector can reach the server directly — without
the bridge it gets no seat, no channel and no self-update (`SETUP.md`).

## Layout & build

- `skills/verstak/SKILL.md` — the door, with skill frontmatter.
- `skills/verstak/methods/*.md` — methods, without frontmatter.
- `skills/verstak/references/*.md` and `templates/` — supporting material, without frontmatter.
- `skills/verstak/scripts/verstak-bridge.mjs`, `opencode-plugin.js` — the stdio-to-HTTP OAuth bridge and the OpenCode plugin, built from `js/` (the shared core plus the English delivery layer); `extensions/verstak.js` — the pi extension. Never edited by hand.
- `verstak.skill` — the only committed derived bundle; contains the complete `verstak/` tree.
- `verstak-opencode-X.Y.Z.tgz` — not committed: the npm package `@verstak/opencode` (the plugin as `index.js` and the bridge beside it), packed by `make pack-opencode` and attached to each GitHub release by the release job, which publishes the same archive to npm once trusted publishing is on (`NPM_TRUSTED_PUBLISH`).
- `home/` — the verstak.ai conversation home's flat catalogue: the door, every method but `product-roadmap`, and the references and templates they point to, as standalone `SKILL.md` files generated from the skill; not part of the plugin.
- `.claude-plugin/` — Claude Code plugin and marketplace metadata.
- `.codex-plugin/`, `.agents/plugins/` — Codex plugin manifest and marketplace.

Run `make deps` once for the `js/` toolchain, `make build` to regenerate the bundle and `home/`, `make check` for the full local gate,
or `make hooks` to rebuild automatically before commits. `make surface` refreshes
the snapshot from the graph server through the bundled bridge when it is reachable.
