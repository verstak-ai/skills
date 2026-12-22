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
   - **the rules of this repository's holon** (`grundsatz` with `attrs.slice="agents"` and `context` to the holon the binding names) and its `slice:reality` checks — `AGENTS.md` only references them;
   - **the working graph's standards** (`attrs.kind="standards"`) and **the person's preferences from mind** (`slice:agents`), where the project's owner confirms them as this repository's rule;
   - **the project owner's direct choice**, by an `ask` card in a case on the holon (in an empty new repository, agree the stack and the gate command briefly — no questionnaire).
   A personal working preference, development ones included, never becomes a project rule without the project owner's authority.

## A compact skeleton for `AGENTS.md`

Aim for 20 KB and keep the whole file at or below 24,000 bytes: past that Antigravity (`agy`) silently cuts it, and Codex cuts at 32,768 bytes together with its global instructions. Measure bytes, not characters. Over the limit → first remove what `verstak` and its methods already say, then move the repository's rules into its holon; checked commands, paths and local exceptions stay. The bridge warns about an oversized file and never shortens it.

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
- **Repository**: code, tests, configs, commands and the code map (this file).
- **Graph**: architectural decisions, their grounds ("why so"), open questions, the map of transformations, this repository's own rules (`grundsatz` marked `slice:agents` in holon `#<holon>`) and the ways of checking reality (`slice:reality` of holon `#<holon>`). Don't retell the graph in code or docs — reference its nodes, unless the repository is public and its readers can't see the graph.
- **Whose fact is it?** — a command or a checked fact about the code goes here; a rule of the project goes to its holon, on the project owner's authority; decisions and knowledge that outlive a refactor go to the project's graph; a one-off move of the work goes as lines in a case (`verstak_case`). Nothing of the user's own goes here — where it lives is the `verstak` door's call.

## Session lifecycle
- **Start and reach**: the binding to graph, holon and role lives in `.verstak.yaml` (or the bridge's registry `~/.verstak-bridge/folders.json`); entering the work, reading the neighbourhood of a change (**entry**, **integrity**), leading cases and `ask` cards — by the `verstak` door.
- **Before and after an edit**: read the recorded decisions in the graph before changing code; decisions go into the graph when they are made (**writing**); behavioural claims are checked on their canonical carrier (**reality-audit**, the holon's `slice:reality` kriyas); after a merge into the trunk — weaving and reconciling code with the graph (**weaving**, **reconcile**).
- **Review and branches**: <the order of branches, PRs and review this repository actually follows>.
```

## Check before handing over

- Every command and path in `AGENTS.md` exists in the repository.
- No `verstak:` block in `AGENTS.md`'s front matter, no contract stamp in its text.
- No personal preference from mind is written into `AGENTS.md` without the project owner's authority, and the rules of personal memory are not retold there.
