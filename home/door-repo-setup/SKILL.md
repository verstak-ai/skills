---
name: door-repo-setup
description: "Reference for the verstak skill: an AGENTS.md and a project gate set up only on the person's direct word — sources in order, no one else's style norms, a compact skeleton, the check before handing over. Load when the door points here; not a task of its own."
---

# An `AGENTS.md` and a project gate, on request — the verstak door

Runs **only on the person's direct word** ("set up / update `AGENTS.md`", "we're starting an empty project, help me set up its rules and gate"). Attaching a folder to the graph lives in `.verstak.yaml` or the bridge's home registry `~/.verstak-bridge/folders.json` (**onboarding**) and needs no `AGENTS.md`.

## Sources, and no imposed norms

1. **Working with Verstak is kept apart from the team's engineering and style rules:**
   - the binding (`graph`, `holon`, `agent_role`) stays in `.verstak.yaml` only (or the folder's entry in `~/.verstak-bridge/folders.json`, for the quiet mode with no file in the folder) — no `verstak:` front-matter block and no contract stamp in `AGENTS.md`;
   - the start, push and merge rituals, the refusal of the blocking question tool once the folder is attached, and the guard against writing into the harness's local memory are the delivery's, carried by the bridge's daemon — create no `.claude/settings.json` hooks and no `.opencode/plugins/verstak-rituals.js` (older copies are taken off by `node ~/.verstak-bridge/verstak-bridge.mjs prepare`).
2. **No one else's style rules by default**: no file-length limits, no mandatory `README` per component, no `IoC/DI`, no foreign git workflow, no "strictest gate" the team didn't choose. Take each engineering norm by the order of its sources:
   - **the repository's own facts** (`Makefile`, `package.json`, `pyproject.toml`, `Cargo.toml`, linter configs, `.github/workflows/`, the real commit history);
   - **the working graph's standards** (`attrs.kind="standards"`) and **the person's preferences from mind** (`slice:agents`), where the project's owner confirms them as this repository's rule;
   - **the project owner's direct choice**, by an `ask` card in a case on the holon (in an empty new repository, agree the stack and the gate command briefly — no questionnaire).
   A personal working preference, development ones included, never becomes a project rule without the project owner's authority.

## A compact skeleton for `AGENTS.md`

Aim for **20 KiB (20,480 bytes)** and keep the whole file **at or below 24,000 bytes**: Antigravity agy truncates rules at that ceiling, below Codex's default 32,768-byte `project_doc_max_bytes` budget. Measure bytes, not characters, before handing over. Remove duplicated methodology prose in favour of `verstak`'s entry points; preserve repository facts, commands and local exceptions. The bridge warns about an oversized file but never shortens it automatically.

Only checked lines go in (no command or path you haven't seen work); where the repository uses Claude Code, add a one-line `CLAUDE.md` holding `@AGENTS.md`:

```markdown
# <Project name>
<One sentence: what the repository does and for whom.>

## Project
- **Stack and build**: <the build and run commands checked against the manifests and CI>.
- **Gate**: `<the repository's one check command, e.g. make check or npm test>` — <the strictness the project owner chose>.
- **Layout**: <the real top-level directories and entry points>.

## Persistence
State lives in the **repository** or the **graph** (`<graph from the binding: .verstak.yaml or the bridge's registry>`) — the harness's local memory is not used.
- **Repository**: code, tests, configs, commands and this repository's way of working (this file).
- **Graph**: architectural decisions, their grounds ("why so"), open questions, the map of transformations and the ways of checking reality (`slice:reality` of holon `#<holon>`). Don't retell the graph in code or docs — reference its nodes, unless the repository is public and its readers can't see the graph.
- **Whose fact is it?** — a rule, command or arrangement of the project itself goes here, on the project owner's authority; decisions and knowledge that outlive a refactor go to the project's graph; a one-off move of the work goes as lines in a case, by the `verstak` door. Nothing of the user's own goes here — where it lives is the `verstak` door's call.

## Session lifecycle
- **Start and reach**: the binding to graph, holon and role lives in `.verstak.yaml` (or the bridge's registry `~/.verstak-bridge/folders.json`); entering the work, reading the neighbourhood of a change (**entry**, **integrity**), leading cases and `ask` cards — by the `verstak` door.
- **Before and after an edit**: read the recorded decisions in the graph before changing code; decisions go into the graph when they are made (**writing**); behavioural claims are checked on their canonical carrier (**reality-audit**, the holon's `slice:reality` kriyas); after a merge into the trunk — weaving and reconciling code with the graph (**weaving**, **reconcile**).
- **Review and branches**: <the order of branches, PRs and review this repository actually follows>.
```

## Narrow-profile reduction

The `prepare` report names a heavy `AGENTS.md` — its bytes, the raw `verstak_*` tool names inlined in it, an old contract stamp — and leaves the file unchanged. The reduction is yours, in this order:

- **Raw tool calls first.** A `verstak_*` call spelled out in the file retells what `verstak` and its methods already teach, and misleads a narrow-profile session, where the raw graph and case tools are hidden behind `verstak_oracle` and `verstak_collab`. Replace it with `verstak`'s entry point — the step's when and why by method name, the exact call shape left to the tool's own description; the neutral skeleton above carries no raw tool name.
- **Retold methodology prose next** — door rules, case mechanics, ontology prose — in favour of `verstak`'s entry points, the way the skeleton does.
- **The repository's own stays:** its checked commands, paths, layout and local exceptions, the norms the project owner chose or confirmed, and the byte budget — aim for 20,480, keep the whole file at or below 24,000.

An old contract stamp goes with the cuts: the binding lives in `.verstak.yaml`. Measure bytes, not characters, after each cut; the warning repeats on the next `prepare` while the file still triggers it.

## Check before handing over

- Every command and path in `AGENTS.md` exists in the repository.
- `AGENTS.md` targets 20,480 bytes and is no larger than 24,000 bytes.
- No `verstak:` block in `AGENTS.md`'s front matter, no contract stamp in its text.
- No personal preference from mind is written into `AGENTS.md` without the project owner's authority, and the rules of personal memory are not retold there.
