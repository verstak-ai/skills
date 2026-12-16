# `verstak-ai/skills`
The `verstak` skill — one door and its methods, onboarding among them, which attaches any folder by `.verstak.yaml` — plus the bundled `verstak-bridge`; consumed by agents in other repos.

## Project
- **Nature**: reusable skill library. Prose: format + surface lint, substance by human diff review; the bundled bridge has a behavioural suite (`make test`).
- **Cost and consumers**: wrong instructions silently degrade agents in other repos every session; bridge failures strand browser login. Corpus ↔ tool sync is the core maintenance obligation.
- **Stack**: Markdown door, methods, references and templates → `verstak.skill`; TypeScript sibling core + English delivery layer under `js/`, esbuild dependency-free outputs; Node + bash gate; release-please versions the plugin marketplace.
- **Gate**: make check (validate + check-bundles + check-surface + check-core + check-api-paths + lint + format-check + typecheck + check-js + test); CI runs the same targets
- **Layout**: code map: docs/STRUCTURE.md (no component READMEs: anything under skills/verstak/ ships in the bundle); traps: graph nodes on #844
- **Feedback reflection**: yes — default
- **Workflow-suite interop**: none

**Load the `verstak` skill first, every session, before any action**, and do the door's `Start` with the addresses of `.verstak.yaml` (graph `r5`, holon #844, role #8498). Code work follows its `methods/code-work.md`. This file holds only this repository's own facts; a line contradicting the method → the door, `Start`, `Alignment`.

**Instruction budget:** target 20,480 bytes; ceiling 24,000 bytes for the whole `AGENTS.md` (agy's truncation ceiling, below Codex's default 32,768-byte budget). Check with `wc -c AGENTS.md`; keep repo facts and pointers, not copies of methods.

**Refused tools:** `AskUserQuestion` (Claude Code) and `question` (OpenCode). Ask by `methods/collaborate.md`, `Asking the user`. Enforcement: `.claude/settings.json` `permissions.deny`, the Claude Code plugin hook through the daemon, and the delivered OpenCode plugin, by the binding.

Owned there, not restated here: start and the #8498 inbox (door, `Start`), branch and worktree, self- and cold review, the after-merge acts, asking in prose never a picker (`methods/code-work.md`), ending questions by axis (`methods/inquiry.md`).

## Persistence
- Only committed repo files and the project graph configure agents; no harness memory. Cleanup: `methods/code-work.md`, `Cleanup`.
- `~/.claude/projects/-Users-...-skills/memory/` does not exist; don't create it. This overrides the harness's invitation to write `project` memory; `.claude/settings.json`'s `PreToolUse` guard exits 2. Placement: the door, `Routes`, Keep. Work state/questions and this project's servers/dated duties belong in `r5`; dates in `attrs`.
- `skills/verstak/` is the source of truth. `verstak.skill`, `~/.claude/skills/` and the plugin cache are derived: never read one as the method or edit it.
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
- **Every method is a step-mapped pair in `r5`.** Phenomenon (`given_as=vollzug`, "Method NAME", #845…): what it is and how kriyas touch it, not a file summary. Applying kriya (#924…): one `contains`-child per phase, each with pariṇāma, `ahara`/`utpatti`, `actor`, `next` to called tool-kriyas (#296, #309, #859…), `upadhi` to composed methods (autonomous's close → weaving #848).
- Owner acceptance is a separate actor's kriya (#1583, #1619, #1658, #1678). New method → new decomposed pair; protocol change → changed sub-kriyas. The shipped file remains source of truth; the map makes tool blast radius, composition and canon drift traversable.
- **Releasing a vimarsha** (`visarjana`): answer node + repo + reachable reality (else the user's attestation). Without all three, prepare it for #1226. The node's `Carrier:` names its closing mode.
- **Skill ↔ tool sync:** surface rename/drop (#833 waves) and matching skill edits land together.

## Reality
Before an execution claim, mode switch or question closure, read its row in `REALITY.md` and put it whole in the `verifier`/`reviewer` brief. Other changes name grounds and rightful act. Format: `make check` on committed `verstak.skill` + `skills/verstak/`. Whether reading changes an agent's behaviour remains unverified.

## Shared surfaces
Touching one obliges checking the others. Found by graph traversal, not by grep — a rule with several consumers looks like one ordinary node.

| Surface | Consumers | Note |
|---|---|---|
| `js/delivery/roles.ts` (the home role files) and `skills/verstak/references/door-repo-setup.md` | every machine `prepare --roles` lays roles on; every `AGENTS.md` set up on request | a role body changed reaches machines on their next `update` or `prepare --roles`; an `AGENTS.md` already written stays as it was until its person asks |
| Frontmatter contract (`scripts/validate-skills.mjs`) | the one `SKILL.md` door | three keys and no others; methods, references and templates have no frontmatter |
| Client output limit (`scripts/validate-skills.mjs`, §5) | OpenCode: door via skill tool, methods/references/templates via read | cuts at 2000 lines / 51,200 bytes; read also cuts each line at 2000 characters. Split long lines at sentence boundaries; recompose overgrown files into verbatim mechanics in `references/` with mandatory pointers, never trim. `SKILL_OUTPUT_SIZES=1` prints sizes (#7597) |
| `methods/assistant.md`'s `## Map`, all methods except `product-roadmap`, door, linked references/templates, descriptions in `scripts/build-home.mjs` | verstak.ai home reads `home/` by name and lifts Map into prompt | one Map, ≤1500 code points. `load_skill` opens one catalogue name only: pointers become method **X**, reference/template `X`, door `verstak`, or explicit rewrites in `build-home.mjs`. Add linked files there and to `HOME_SKILLS` in `scripts/validate-skills.mjs`; build checks it |
| `collaborate` address-line contract | this skill + the bridge that relays a human onto an agent's channel | deliberately duplicated: neither side can read the other's copy, so drift is caught by meaning alone |
| grundsatz nodes in #844 (writing/placement rules) | several applying kriyas each, via `upadhi` | a duplicate principle grows here unseen — one rule under two nodes with disjoint consumers, fixed on one and stale on the other |
| Sibling delivery (holon #1506) | its own deployment, on a separate graph instance | a realm address hardcoded in a skill does not survive the crossing |
| The bridge core `js/{bridge,shared,opencode,extension,watchdog,cli}` | the sibling delivery, which owns it; our build | copied byte for byte, pinned by `js/core.lock`; a core change lands upstream with its suite and comes here by `scripts/sync-core.sh` |
| The export set of `js/delivery/index.ts` | every core file (it imports the layer by this one path) | a missing or reshaped export is a `make typecheck` error in the core; a new core export lands here in the same sync |
| Skill layout: `js/delivery/product.ts` (`BRIDGE_SKILL`, `BRIDGE_FILE`, `PLUGIN_FILE`, `SKILL_STAMP_MASK`), `js/build.mjs`, `js/tests/built.mjs`, `scripts/check-outputs-frozen.sh`, `scripts/pack-opencode.mjs`, `.mcp.json`, `hooks/hooks.json`, `.codex-plugin/plugin.json`, `SETUP.md` | set recognition (`verstak/SKILL.md` + `verstak/scripts/verstak-bridge.mjs`), self-update, doctor, plugin MCP, OpenCode's bridge beside `index.js`, installers | move all layout consumers together; released bridges still fetch their old path |

## Stack
- Claude Code marketplace and Codex plugin: `verstak@verstak-ai`. **release-please** alone bumps `.claude-plugin/plugin.json` from squash titles on `main` (feat → minor, feat!/BREAKING → major, else patch); merging its release PR writes versions, `CHANGELOG.md`, tag `vX.Y.Z`, GitHub Release.
- Every shipped file is dependency-free. esbuild's dev-only toolchain and sole lockfile live in `js/` (Node 22, `.nvmrc`), never root: Claude Code runs `npm ci` when a plugin root carries one.
- Committed JS outputs: `skills/verstak/scripts/{verstak-bridge.mjs,opencode-plugin.js}`, `extensions/verstak.js`, `hooks/{onboard,rituals}.mjs`. Only release `bundle-sync` writes them (`make build-release`); working copies/tests build dev to `dist/dev/`.
- `.github/workflows/ci.yml`: corpus format/surface and JS core boundary, lint, format, types, release-build, behaviour.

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
| Bridge behaviour (offline, local fake graph + OAuth server) | `make test` (builds `dist/dev`, then `js/tests/*.test.mjs` with `VERSTAK_BRIDGE_NO_BROWSER=1` and `open`/`xdg-open` stubs first on `PATH` that fail the run if called; `scripts/reap-test-bridges.mjs` then kills and fails on any dev-build bridge left running) |
| Refresh the surface snapshot: from the asset nks-mcp tags on each release (versioned, via `fj`); fallback — the live server (network + authorized grant, through the bundled bridge) | `make surface-asset V=X.Y.Z`; fallback `make surface` |

`make validate` also bans Cyrillic and the retired delivery name in every tracked text file except `CHANGELOG.md`.

## Project structure
The code map: `docs/STRUCTURE.md`.

## Code conventions
- Graph references: `(graph @nks/nks-dev, node #N)` in scripts/tests/this file, **never `skills/`**: consumers lack this graph and `methodology`, seqs vary. Name concepts; only syntax placeholders (`#42`, `#N`, GitHub `#123`). Built scripts/extensions retain sibling core comments.
- **Frontmatter:** read `scripts/validate-skills.mjs` before adding keys. Quoted `slash` and description `<`/`>` silently fail loaders (claude.ai drops the plugin). Description carries explicit triggers.
- **One skill:** `/verstak:verstak` (plugin), `/verstak` (flat). New method → `methods/NAME.md`, no frontmatter, door route and graph pair; no component lists in marketplace/plugin manifests.
- **Prose is product:** surgical edits, matching register/terminology (`methods/code-work.md`). Every tool reference must be live; create-flow guidance carries shipped `CHECKS:` behaviour (#849, #833).
- **Limits and drift:** verify the toolbox before claiming it cannot do something; ask the sibling holder who does it. Merge is not deploy; observed behaviour beats a stale description. Prefer `action="?"`, descriptions and output hints to retelling flags/refusals: surface lint catches names, not behavioural drift.
- **First-try guidance belongs in methods:** actual call and trap there; `references/` carries full shape, failure tables, harness detail. Witness: the socket call hidden in `collaborate-channel.md` was missed twice.
- **Prose instructs, not moralises:** a worthwhile question + checkable signs; where over/under-application is possible, name the costlier error.
- **Terminology:** `phenomenon` is the typed primitive (`given_as`/`ahara`/`upadhi`/`context` target), `node` generic; `kriya`/`holon`/`karta`/`vimarsha` follow ontology; no `entity`.
- **Tests:** format/surface gates + human diff review for prose. `js/tests/minding-contract.test.mjs` pins phrases, not behaviour; rewording updates it in the same commit. `hook-projection.test.mjs` checks shell syntax/fixture events, not live loading. Core behaviour belongs upstream; delivery/build changes carry tests in the same commit, red on old code (`VERSTAK_BRIDGE_PATH=OLD_COPY make test`).

## What to update when
- `AGENTS.md` — repo conventions change; `docs/STRUCTURE.md` — the layout changes (its `one skill (…)` line is linted against the tree).
- `REALITY.md` — a carrier appears, changes or turns out unreachable; dated measurements go to the graph.
- `js/core.lock` and the core — when the sibling delivery's core moves: `scripts/sync-core.sh`, then `make check` (`Shared surfaces`, the core and export rows).
- `fixtures/surface.json` — the tool surface renames, drops or adds a name, parameter or enum: the refresh row in `Commands`, review the diff, commit.
- `README.md` — the skill and method tables, whenever the set changes.
- `DERIVATION.md` — walk it after any methodology-canon change; extend it when a new canon landmark is projected into a skill.
- `methods/onboarding.md` + `references/door-repo-setup.md` — improving how a folder is attached and an `AGENTS.md` set up on request; a change that makes written files wrong is named in the release notes.
- `references/collaborate-delegation.md` + `js/delivery/roles.ts`, `references/establish-mcp-harness-surfaces.md`, `references/establish-mcp-hooks.md` — when the harnesses' agent-file surfaces, or where a harness reads instructions and fires automation, change (re-verify checklists: `DERIVATION.md`, Extra sync obligations).
- `methods/collaborate.md` — when the bridge that relays a human onto an agent's channel changes its address line (`re #SEQ vVERSION`; `Shared surfaces`, the `collaborate` row): a field added, dropped or renamed lands here in the same breath.
- `r5`, #844 — every merge: both halves of every touched method to the shipped state (`Graph work here`), then the after-merge acts (`methods/code-work.md`, `After merge`).

## Git workflow
- Conventional commits/PR titles (`feat:`, `fix:`, `chore:`, `docs:`…), branches `feat/…`, `fix/…`, `chore/…`.
- **Squash title alone reaches `main` and release-please.** Use the branch's highest type (any feat → feat), phrased as a changelog line. Witness: four feats shipped as a patch under a fix title.
- PR body: 1–2 English lines + case number; no co-author trailer.
- One gate: `make check`, same targets in PR/main CI. Pre-commit rebuilds/stages `verstak.skill`; inspect prose diff by eye.
- One batch/branch/PR, own `.worktrees/<branch>`, **freshly fetched `origin/main`** with remote named (`methods/code-work.md`, `Branch and worktree`). Branching from a squashed branch replays merged work. Main checkout holds `main`; delete branches there. Remove abandoned clean trees only when forge branch merged/deleted; name uncommitted/unmerged work to holder. **Never touch `.worktrees/orchestra-<id>`**: orchestrator owns it.
- Prose self-review: wrong/refused act, scolding without signs, implied obligations, stale sibling wording.
- **Never push `main`.** Push branch and open PR (`gh pr create`) yourself; follow-ups stay there.
- **One review per batch** (owner #10496): passed scope is not re-reviewed; fixes check delta by `Cold review`. Only instructions causing wrong acts/refusals hold merge/tag; other findings go to next batch. Wording is behaviour.
- Forge CLI `gh`; watch PR in background, fix red, keep socket open. **Done = PR merged** on github.com/verstak-ai/skills (`gh pr view N --json state` or merge hook). Agent merges its own PRs, release PR too, on green CI + required review (owner, 2026-10-09). Never `--admin` or past red.
- **Release waves** (owner #10442): several changes per release PR. Frozen candidate: full `Cold review`, skill bodies read by different model families, findings numbered by criteria below; separate Fable corpus reading for coherence, integrity, harmony and repeats. Brief by touched nodes/arrows/criteria, never expected verdict; fix or explicitly answer every Fable finding before tag.
- **Skill-body criteria** (#8077): 1 canon trace (`DERIVATION.md`); 2 tool-surface fidelity; 3 call contract in tool descriptions, when/why in methods, no transcription; 4 one norm/home, no repeating layer; 5 obligations explicit; 6 no dead weight/bans without signals, retired removed whole; 7 corpus teaches one thing per subject; 8 routing/triggers reach right method; 9 client output limits; 10 behavioural probes where available; 11 English (`DERIVATION.md`); 12 disk/door/README inventory agrees. Judge 3/7/8/12 over whole corpus.
- Never `--no-verify`, `--force`, `--no-gpg-sign`, `git reset --hard` without explicit instruction.

## Role file tails
#### all roles
- Use this repository's sibling-deployment bridge prefix (`Local overrides`, Graph access) for stand, join and writes.

#### designer, worker
- Edit prose in `skills/verstak/`, surgically in its register; run `make check` before reporting. Never hand-edit bundle, home or built JS: `make build` regenerates bundle/home, pre-commit stages them; release job writes JS.

#### reader
- Read methods from `skills/verstak/`, not derived `verstak.skill`, `home/`, installed `~/.claude/skills/` or plugin cache: installed copies routinely lag.

#### reviewer
- Apply `Git workflow`'s prose self-review and each touched `Shared surfaces` row.

#### verifier
- Format: `make check` on committed bundle + source; stale bundle fails.

## Local overrides
- **Graph access:** `r5` uses the sibling deployment's bridge/door. Its tool prefix (read from `_orient`, `_case`, `_stand`, `_look`…) replaces `verstak_` in method calls. None listed → `methods/establish-mcp.md`. Shipped `skills/` names stay `verstak_*`.
- **Rituals come from the delivery in both harnesses**: no repository-local start, push or merge hook and no `.opencode/plugins/verstak-rituals.js` here; the Claude Code plugin's `hooks/rituals.mjs` and the delivered OpenCode plugin speak them by the binding `.verstak.yaml`, through the bridge's daemon.
- `js/tests/reposigns.test.mjs` pins this repository as attached in both harnesses (the binding names graph, holon and role).
- **Full-gate exception, this repo only** (owner #864): full local and PR/main CI `make check`, no module selection/result cache; local/CI repetition allowed. Revisit on measured substantial CI-cost growth.
- **Shared surfaces** are listed although the method lists none: their consumers sit where a traversal from #844 doesn't reach — another graph's copy of a contract, a separate instance.
