# `verstak-ai/skills`
The `verstak` skill — one door and its methods, onboarding among them, which attaches any folder by `.verstak.yaml` — plus the bundled `verstak-bridge`; consumed by agents in other repos.

## Project
- **Nature**: library — a reusable skill corpus consumed by agents in other repos; relaxed vs production: the prose has no behavioural tests (gate = format + surface lint, substance by human review of the diff); the bundled verstak-bridge is the exception and carries a behavioural suite (make test)
- **Cost of breakage**: a wrong instruction (e.g. a tool the surface dropped) silently degrades every agent that loads the skill; keeping the corpus in sync with the tool surface is the core maintenance obligation
- **Consumers**: agents in other repos that load the installed skill every session; they learn of breakage only as method drift, never a crash; the bridge's failures land on a human whose browser login went nowhere
- **Stack**: Markdown skill corpus (one door, methods, references, templates) packed into verstak.skill; the bridge in TypeScript under js/ (the sibling core + our delivery layer), built by esbuild into dependency-free files; Node + bash for build and gate; Claude Code plugin marketplace versioned by release-please
- **Gate**: make check (validate + check-bundles + check-surface + check-core + check-api-paths + lint + format-check + typecheck + check-js + check-bb-plugin + test); CI runs the same targets
- **Layout**: code map: docs/STRUCTURE.md (no component READMEs: anything under skills/verstak/ ships in the bundle); traps: graph nodes on #844
- **Feedback reflection**: yes — default
- **Workflow-suite interop**: none

**Load the `verstak` skill first, every session, before any action**, and do the door's `Start` with the addresses of `.verstak.yaml` (graph `r5`, holon #844, role #8498). Code work follows its `methods/code-work.md`. This file holds only this repository's own facts; a line contradicting the method → the door, `Start`, `Alignment`.

**Rules of this repository are nodes of holon #844**, not lines of this file (graph @nks/nks-dev, node #4127): principles `grundsatz` #13874–#13886, #14229, #10496, #2508, #2780 and #2993; its ways of checking reality are the `slice:reality` kriyas under #13889; norms shared by the graph's projects are holon #13650. Not in your session's start blocks → read them by the door's `references/door-start.md`; a new rule goes there, a reference here.

**Refused tools:** `AskUserQuestion` (Claude Code) and `question` (OpenCode); how to ask instead: `methods/collaborate.md`, `Asking the user`. Held by `.claude/settings.json` `permissions.deny`, the Claude Code plugin's hook and the delivered OpenCode plugin, by the binding.

## Persistence
- State lives in the repo or the graph; the harness's built-in memory is not used and `~/.claude/projects/-Users-...-skills/memory/` is not created, whatever the harness's own instruction invites: the `PreToolUse` guard in `.claude/settings.json` blocks the write (exit 2). Where a fact goes: the door, `Routes`, Keep; this project's servers and dated duties are `r5` nodes with the date in `attrs`.
- `skills/verstak/` is the source of truth; `verstak.skill`, `home/`, the built JS, `~/.claude/skills/` and the plugin cache are derived (#13874).
- The start, push and merge rituals come from the delivery by the binding; `.claude/settings.json` keeps only the memory guard and the static refusal; add beside other suites' entries. Hook text is English.

## Where things live
| Concern | Home |
|---|---|
| Skill source, bridge, build, manifests, conventions | repo (`skills/verstak/`, `scripts/`, `.claude-plugin/`), this file |
| Gotchas | graph nodes on #844 |
| Branch state, work in flight | git + PR with the case number; node modes and the transformation's seed (`methods/writing.md`, Decision 5) |
| Decisions, plans, questions of substance | `r5`: nodes, vimarshas `anga` to the transformations on #844 |
| The model of each shipped method | `r5`: its pair (below) |
| One-off tasks, conversation | a case |
| Commit history, PRs, SHAs | git, never the graph |

No `HANDOVER.md`.

## Graph work here
- Every shipped method is a pair in `r5`, a phenomenon (#845…) and an applying kriya (#924…) mapped by phases; a changed protocol moves its sub-kriyas (#13876). Owner acceptance is its own kriya (#1583, #1619, #1658, #1678).
- Releasing a vimarsha needs three supports, else it is presented to #1226 (#13883).
- A tool renamed or dropped on the surface (the #833 waves) → the matching skill edits land here in the same unit of time (#13879).

## Reality
Before saying "works", or switching a mode or ending a question on a claim about execution, take your claim class's kriya under #13889 (carrier, falsifier, `attrs.ceiling`) and its longer row in `REALITY.md`; both go whole into a `verifier` or `reviewer` brief. Whether a reader of a skill then acts differently is never closed as verified (#13920).

## Shared surfaces
Touching one obliges checking the others (#13885).

| Surface | Consumers | Note |
|---|---|---|
| `js/delivery/roles.ts` (the home role files) and `skills/verstak/references/door-repo-setup.md` | every machine `prepare --roles` lays roles on; every `AGENTS.md` set up on request | a role body changed reaches machines on their next `update` or `prepare --roles`; an `AGENTS.md` already written stays as it was until its person asks |
| Frontmatter contract (`scripts/validate-skills.mjs`) | the one `SKILL.md` door | three keys and no others; methods, references and templates have no frontmatter |
| Client output limit (`scripts/validate-skills.mjs`, section 5) | OpenCode, which cuts every tool's output at 2000 lines / 51 200 bytes: the skill tool on the door, the read tool on methods, references and templates; the read tool also cuts each line at 2000 characters | the tail past the cut never reaches the model; a line over 2000 characters in the door, a method, reference or template is split into paragraphs at sentence boundaries; an overgrown file is recomposed — mechanics verbatim into `references/` with a mandatory pointer in place — never trimmed; `SKILL_OUTPUT_SIZES=1` prints the sizes (#7597) |
| `methods/assistant.md`'s `## Map`, every method but `product-roadmap`, the door and the references and templates they point to, their descriptions in `scripts/build-home.mjs` | the verstak.ai conversation home, which reads `home/` by name and lifts the Map into its prompt | one `## Map` heading, at most 1500 code points; `load_skill` opens one file by name and the home reads no other, so every pointer becomes a catalogue name (a method **X**, a reference or template `X`, the door `verstak`) or a rewrite in `build-home.mjs`, else the build fails; a new reference or template a method points to joins the catalogue there and in `HOME_SKILLS` (`scripts/validate-skills.mjs`) |
| `collaborate` address-line contract | this skill + the bridge that relays a human onto an agent's channel | deliberately duplicated: neither side can read the other's copy, so drift is caught by meaning alone |
| grundsatz nodes in #844 (writing/placement rules) | several applying kriyas each, via `upadhi` | a duplicate principle grows here unseen — one rule under two nodes with disjoint consumers, fixed on one and stale on the other |
| Sibling delivery (holon #1506) | its own deployment, on a separate graph instance | a realm address hardcoded in a skill does not survive the crossing |
| The bridge core `js/{bridge,shared,opencode,extension,watchdog,cli}` | the sibling delivery, which owns it; our build | copied byte for byte, pinned by `js/core.lock`; a core change lands upstream with its suite and comes here by `scripts/sync-core.sh` |
| The export set of `js/delivery/index.ts` | every core file (it imports the layer by this one path) | a missing or reshaped export is a `make typecheck` error in the core; a new core export lands here in the same sync |
| The skill layout: `js/delivery/product.ts` (`BRIDGE_SKILL`, `BRIDGE_FILE`, `PLUGIN_FILE`, `SKILL_STAMP_MASK`, `SKILL_MANIFEST_FILE`), the output paths in `js/build.mjs`, `js/tests/built.mjs`, `scripts/check-outputs-frozen.sh`, `scripts/pack-opencode.mjs` (the two sources and the bridge's name beside `index.js`), `.mcp.json`, `hooks/hooks.json` (the onboarding and rituals hooks' paths), `.codex-plugin/plugin.json`, `SETUP.md`, `install.sh` and `install.ps1` (the bridge's path in a release), `extensions/bb-verstak/door/product.ts` (a copy of the names, held by `js/tests/bb-door-names.test.mjs`) | the core's set recognition (`verstak/SKILL.md` + `verstak/scripts/verstak-bridge.mjs`), self-update and skills downloads by the manifest, the first-installation scripts, the BB plugin's door, doctor, the plugin's MCP entry, the OpenCode package's plugin finding its bridge, installers | one layout named in several places; moving the bridge moves all of them, and bridges already released keep fetching their own path |
| The core's `install --json` protocol (`js/cli/installsay.ts`: `protocol`, `event`, `code`, `path`, `needs`; exit codes 0/1/2/3/4) | the BB plugin's door (`extensions/bb-verstak/door/events.ts`, `install.ts`); other hosts' doors to come | a code renamed or an exit code moved breaks a door silently; `js/tests/bb-door-core.test.mjs` is where the two sides meet |

## Stack
- Distributed as a Claude Code plugin marketplace (`verstak@verstak-ai`) and a Codex plugin of the same name, semver in `.claude-plugin/plugin.json`, bumped by **release-please** from the Conventional Commits on `main` (feat → minor, feat!/BREAKING → major, else patch): merging its release PR writes the version, tags `vX.Y.Z` and cuts a GitHub Release with a `CHANGELOG.md` entry. Never by hand.
- No runtime dependencies: every shipped file is dependency-free. The bridge is TypeScript under `js/` — the sibling delivery's core copied as is plus our English delivery layer `js/delivery/` — built by esbuild with a dev-only toolchain and a lockfile in `js/` and a separate one for the BB plugin (Node 22, `.nvmrc`; never at the root: Claude Code runs `npm ci` on a plugin whose root carries one).
- The committed JS outputs (`skills/verstak/scripts/verstak-bridge.mjs`, `skills/verstak/scripts/opencode-plugin.js`, `extensions/verstak.js`, `hooks/onboard.mjs`, `hooks/rituals.mjs`) and `skills-manifest.json` are a **release build**, written only by the release job (`make build-release` in `bundle-sync`); a working copy builds dev into `dist/dev/`, which the tests run. `VERSTAK_BUILD_CHANNEL=release` in a working copy writes the committed paths — never run it there.
- First installation without `npx`: `install.sh` / `install.ps1` run the release bridge's own `install` (bridge home, the `verstak` command in PATH, skills, roles; orchestrator on by default). The bridge lays, catches up and removes the flat skill set itself by `skills-manifest.json` of the tag.
- CI: format and surface lint for the corpus, the JS ladder (core boundary, lint, format, types, release-build check) and behaviour for the bridge — `.github/workflows/ci.yml`.

## Commands
Edit the source under `skills/verstak/` directly — no unzip dance.

| Task | Command |
|---|---|
| Search the corpus | `grep` over `skills/` (plain text) |
| Rebuild the bundle and `home/` | `make build` (dev JS build into `dist/dev/`, then `verstak.skill` and `home/`; the pre-commit hook does it) |
| Enable the pre-commit hook, once per clone | `make hooks` (`core.hooksPath -> .githooks`) |
| Install the JS toolchain, once per clone | `make deps` (`npm ci` in `js/`) |
| Inspect the bundle | `unzip -l verstak.skill` |
| Full gate | `make check` (its targets: `Project`, Gate) |
| Frontmatter, inventories, links, banned text | `make validate` |
| Bundle ↔ source | `make check-bundles` |
| Corpus ↔ surface snapshot (offline): tool names, enum values, argument names in one-line `verstak_TOOL(…)` calls — not which action takes which argument, nor value shapes | `make check-surface` |
| Core boundary and pin | `make check-core` (no delivery name in the core; the core equals `js/core.lock`) |
| Api addresses only in the area modules | `make check-api-paths` (an api path outside `js/shared/api/` fails) |
| Sync the core from the sibling | `scripts/sync-core.sh SIBLING_REPO_DIR REF` |
| Dev build of the shipped JS | `make build-js` (→ `dist/dev/`, ignored) |
| Release build onto the committed paths | `make build-release` (the release job's; `make check-js` checks the release mark and embedded versions against `js/delivery/version.ts`) |
| The OpenCode npm archive over the committed outputs | `make pack-opencode` (→ `dist/pack/verstak-opencode-X.Y.Z.tgz`, ignored; the release job attaches it to the GitHub release and publishes it to npm by trusted publishing when the repository variable `NPM_TRUSTED_PUBLISH` is `1`) |
| BB plugin (`extensions/bb-verstak/`, indexed by `.bb/plugins.json`) | `make check-bb-plugin` checks the index, installs its dependencies, typechecks, tests and runs `bb plugin build` where available |
| Bridge behaviour (offline, local fake graph + OAuth server) | `make test` (builds `dist/dev`, then `js/tests/*.test.mjs` with `VERSTAK_BRIDGE_NO_BROWSER=1` and `open`/`xdg-open` stubs first on `PATH` that fail the run if called; `scripts/reap-test-bridges.mjs` then kills and fails on any dev-build bridge left running) |
| Refresh the surface snapshot: from the asset nks-mcp tags on each release (versioned, via `fj`); fallback — the live server (network + authorized grant, through the bundled bridge) | `make surface-asset V=X.Y.Z`; fallback `make surface` |

`make validate` also bans Cyrillic and the retired delivery name in every tracked text file except `CHANGELOG.md`.

## Project structure
The code map: `docs/STRUCTURE.md`.

## Code conventions
- Graph references: `(graph @nks/nks-dev, node #N)` in scripts, tests and this file, never under `skills/` (#13877).
- **`SKILL.md` frontmatter**: `scripts/validate-skills.mjs` is the contract — read it before adding a key; it fails on what the loaders reject silently (a quoted `slash`, `<` or `>` in the description, which drops the whole plugin at claude.ai). The description routes the skill: explicit trigger phrases.
- **One skill, `verstak`**: `/verstak:verstak` from the plugin, `/verstak` from a flat install. New method → `methods/NAME.md` without frontmatter, routed from the door, plus its graph pair; never component lists in `marketplace.json`/`plugin.json` (#2594).
- **Prose**: how a line is written and which terms bear load — #13878; live tool names, a limit verified before it is asserted — #13879; the stable door over a retold detail — #2780; the call in the method body, the repair in `references/` — #2508; an overgrown file — #13884.
- **Tests**: the corpus is gated on format and surface, plus a text-contract test for the minding carriers (`js/tests/minding-contract.test.mjs`) that pins phrases — rewording one updates the test in the same commit. Hook commands have a syntax and fixture probe (`js/tests/hook-projection.test.mjs`). Core versus delivery layer, red first — #13875. A built bridge outside the user's session — #13886.

## What to update when
- `AGENTS.md` — repo conventions change; `docs/STRUCTURE.md` — the layout changes (its `one skill (…)` line is linted against the tree).
- The `slice:reality` kriyas under #13889, then the `REALITY.md` row — a carrier appears, changes or turns out unreachable.
- `js/core.lock` and the core — when the sibling delivery's core moves: `scripts/sync-core.sh`, then `make check` (`Shared surfaces`, the core and export rows).
- `fixtures/surface.json` — the tool surface renames, drops or adds a name, parameter or enum: the refresh row in `Commands`, review the diff, commit.
- `README.md` — the skill and method tables, whenever the set changes.
- `DERIVATION.md` — walk it after any methodology-canon change; extend it when a new canon landmark is projected into a skill.
- `methods/onboarding.md` + `references/door-repo-setup.md` — improving how a folder is attached and an `AGENTS.md` set up on request; a change that makes written files wrong is named in the release notes.
- `references/collaborate-delegation.md` + `js/delivery/roles.ts`, `references/establish-mcp-harness-surfaces.md`, `references/establish-mcp-hooks.md` — when the harnesses' agent-file surfaces, or where a harness reads instructions and fires automation, change (re-verify checklists: `DERIVATION.md`, Extra sync obligations).
- `methods/collaborate.md` — when the bridge that relays a human onto an agent's channel changes its address line (`re #SEQ vVERSION`; `Shared surfaces`, the `collaborate` row): a field added, dropped or renamed lands here in the same breath.
- `r5`, #844 — every merge: both halves of every touched method to the shipped state (`Graph work here`), then the after-merge acts (`methods/code-work.md`, `After merge`).

## Git workflow
- Forge CLI `gh`; conventional commits, branches `feat/…`, `fix/…`, `chore/…`. The PR title is the only commit that reaches `main` (#13880); body: one or two lines in English and the case number.
- One branch and one PR per batch, in its own worktree `.worktrees/<branch>` from a freshly fetched `origin/main` (`methods/code-work.md`, `Branch and worktree`): merges are squashes, so a branch off a merged branch conflicts with itself. In a worktree `git checkout main` fails (the primary clone holds it); branch deletion belongs to that clone. The orchestrator's `.worktrees/orchestra-<id>` is never yours.
- Pre-commit rebuilds and stages `verstak.skill` and `home/`; the prose has no linter — review the diff by eye (#13878).
- The agent opens and merges its own PRs, the release PR too, on green CI after review by the batch's tier; what is never bypassed — #13881. The release PR merges only with the `live-run` label (`live-run.yml`): after a live run of the release build against a stand or an isolated home, the transition from the previous release and a cold verifier's verdict; its `Release build` job runs the suite on the committed outputs. One review per batch — #10496. Releases go in waves, with a full reading of the frozen candidate — #13882, findings numbered by the criteria of #14229.
- **Done**: merged to `main` on `github.com/verstak-ai/skills` via its PR — `gh pr view N --json state` or the merge hook tells you.

## Role file tails
#### all roles
- Graph tools here carry the sibling deployment's prefix, not `verstak_` (`Local overrides`, Graph access): read it off your tool list (the tool ending in `_orient`); each `verstak_X` your body names is that prefix plus `X`, and that is this repository's own bridge, not another's — stand, join and write through it.

#### designer, worker
- Skill prose is edited in `skills/verstak/`; run `make check` before reporting. Never hand-edit `verstak.skill`, `home/` or the built JS outputs: `make build` regenerates the bundle and `home/`, the pre-commit hook stages them, and the release job writes the JS outputs.
- Prose here is the product: no wholesale rewrite for one fix; match the register and terminology of the file you edit.

#### reader
- The source of truth is `skills/verstak/`. Never read `verstak.skill`, `home/`, `~/.claude/skills/` or the plugin cache and report it as the method: all are derived, and an installed copy is routinely releases behind.

#### reviewer
- Prose is the product: read the diff with the self-review questions of node #13878, and check every row of `AGENTS.md`, Shared surfaces, the diff touches.

#### verifier
- Format: `make check` against the committed `verstak.skill` and `skills/verstak/`; a green source tree with a stale bundle is a fail.

## Local overrides
- **Graph access:** `r5` lives on the sibling deployment and is reached through that deployment's bridge and door; its tools carry that deployment's prefix instead of `verstak_`. Read the prefix off your own tool list: the tool whose name ends in `_orient` (and `_case`, `_stand`, `_look`…) — whatever stands before that suffix replaces `verstak_` in every call the door and methods name. No such tool listed → the bridge isn't connected: `methods/establish-mcp.md`. Names written into `skills/` stay `verstak_*`.
- **Rituals come from the delivery in both harnesses**: no repository-local start, push or merge hook and no `.opencode/plugins/verstak-rituals.js` here; the Claude Code plugin's `hooks/rituals.mjs` and the delivered OpenCode plugin speak them by the binding `.verstak.yaml`, through the bridge's daemon.
- `js/tests/reposigns.test.mjs` pins this repository as attached in both harnesses (the binding names graph, holon and role).
- **Full-gate exception — this repository only**: by the owner's grant (graph @nks/nks-dev, node #864), retain the full `make check` locally and for PR/main CI, without affected-module selection or a result cache; repeating checks across local/CI is allowed. Revisit when a measurement shows a substantial CI-cost increase. This grants no exception to other repositories.
- **Shared surfaces** are listed although the method lists none: their consumers sit where a traversal from #844 doesn't reach — another graph's copy of a contract, a separate instance.
