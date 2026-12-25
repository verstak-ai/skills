---
name: collaborate-delegation
description: "Reference for the collaborate, foreman, architect and code-work skills: the home set of subagent role files the bridge lays without a model pin, the ten roles and their returns, the satellite entry and the launch rules. Load when one of those skills points here; not a task of its own."
---

# Delegating to subagents — the home set of role files and their models

The bridge projects the home set of ten role files (`~/.claude/agents/*.md`, and with OpenCode configured `~/.config/opencode/agents/*.md`) deterministically, without a model reading templates:

```sh
node ~/.verstak-bridge/verstak-bridge.mjs prepare --roles
```

`update` and a plain `prepare` on the person's machine do the same. The repository's working tree gets no role files (a local one in the repository is allowed only as a deliberate project override); a person's own agent file without the delivery's mark is never overwritten.

## Models — no pin in the file

The projected role files carry no `model:` field:
- **nothing set in mind yet** → the subagent inherits the calling session's model: no question to the person at start, no slide to a cheap model;
- **the person's preferences in mind about models set or changed** → the bridge gives them with their personal rules at the session's start, and the launching agent passes the chosen model as a parameter of the subagent call (in OpenCode the delivered plugin puts it in). A new choice of the person's takes effect at once in every repository, with no file regenerated.

## Ten roles and their return

| Role | Tier | What for | Returns to the caller |
|---|---|---|---|
| `reader` | middle | broad reconnaissance of files and logs (read-only, enters no case) | `STATUS:` + `NODES:` + `file:line` leads (≤12 lines) |
| `recaller` | middle | the **entry** recall ladder's search in the graph (read-only, enters no case; the caller opens the node) | `STATUS:` + `NODES:` + the `#N` found, `SEARCHED:`, `QUESTIONS:` (≤12 lines) |
| `worker` | top | code, tests, the gate, structured file edits by a self-contained brief (no graph writes) | `STATUS:` + `NODES:` + artifact paths and a one-line summary each |
| `designer` | top | design documents from a decision already made, from code and graph (no graph writes) | `STATUS:` + `NODES:` + outcome and open questions (≤16 lines) |
| `weaver` | top | the volume edit of many nodes a decision touches, on its own satellite bridge | `STATUS:` + `NODES:` + the `#N` changed and divergences (≤16 lines) |
| `ingester` | middle | the intake and weaving of a story with many doers, by **intake** and the decider's sketch, on its own satellite bridge | `STATUS:` + `NODES:` + transitions, joints and questions of substance (≤16 lines) |
| `reviewer` | top | cold review of a branch's diff against the trunk, plus a read-only `INTEGRATION` report | `STATUS:` + `NODES:` + `file:line` findings + `INTEGRATION` (≤16 lines) |
| `verifier` | top | cold acceptance of behaviour on its canonical carrier, by the ways of checking the graph holds (**verifier**) and **reality-audit** | `STATUS:` + one `VERDICT: verified\|provisional\|contradicted\|blocked` line per claim, with evidence |
| `deputy` | middle | Deputy Chief of Staff (`post=deputy-chief-of-staff`), leading only the cases of an area the **foreman** assigned (take cards, receipts, deadlines) | `STATUS:` + nodes + the table "subject → case → holder → set → answer → remainder" |
| `oracle-architect` | top | an architectural synthesis across holons and a heavy code-to-graph reconciliation in a narrow session, on a satellite with `--capabilities oracle` (**oracle**, `The return pendulum and the oracle-architect subagent`) | `STATUS:` + `NODES:` + a verified synthesis, its evidence ceiling and the forks left to the owner (≤16 lines) |

## The satellite bridge and the launch rules

- Each Claude Code role file carries its own stdio entry `verstak-sub-<role>` with the `--satellite` flag, and `disallowedTools` on the caller's bridges; in OpenCode the delivered plugin raises a separate bridge for each child session:

```yaml
mcpServers:
  - verstak-sub-worker:
      type: stdio
      command: node
      args: ["-e", "const p=require('path').join(require('os').homedir(),'.verstak-bridge','verstak-bridge.mjs');process.argv.splice(1,0,p);import(require('url').pathToFileURL(p).href)", "--", "--satellite"]
disallowedTools: mcp__verstak-bridge, mcp__plugin_verstak_verstak, mcp__verstak
```

- For every writing or accepting role (`worker`, `designer`, `weaver`, `ingester`, `reviewer`, `verifier`, `deputy`) the brief's first line is `verstak <graph> <role> case #N from <your seat>`, in the assignment's child case (`open_room` with `parent_room`; `verstak`, `Work goes to subagents`); in Claude Code no more than one writing or accepting run per role file at a time. `reader` and `recaller` take no seat and run in parallel freely.
- **The bridge didn't come up** (no `verstak_*` tools, an API 400 about `input_schema`, or `satellite_of` refused as "this bridge is a session's bridge") → the subagent uses no other bridge, calls no `verstak_stand`, `join` or `leave`, and says so on the line after `STATUS:`; the caller writes the outcome into the case itself and checks `node ~/.verstak-bridge/verstak-bridge.mjs doctor` (and `prepare --roles` where needed).
- An agent launched by `opencode run` from the CLI runs only with `--standalone`, or with an explicit `opencode session delete <id>` of its own run when it ends, so the seat doesn't hang after the process.

## Raised by hand

An agent raised by the launcher's own command (`bb thread spawn` and the like), past a role invitation, is ended by no machine: whoever raised it ends it on acceptance, in one move, without asking the user again:

1. Check for a remainder: apart from the child case you are about to close, the seat has no open cases, lines or questions (`verstak_channel(action="agents", realm)`), its working tree no unmerged edits. A remainder → finish or move it first; until then the seat stays standing.
2. Propose closing its child case (`propose_close`).
3. Stop the seat: `verstak_channel(action="stop", realm, standing=<the id from agents>)`.
4. Archive the thread by the launcher's own means (`bb thread archive <id>`).

The bridge doesn't end one raised by hand: it only names to the lead, in the pulse, the one whose turn is over and whose seat is empty. A person may have opened such a thread too — end only your own.

A run the bridge raised by an invitation is not ended this way: the bridge ends it. A session's subagent is ended by its harness when the run ends; take off its satellite seat only if it stayed standing.

## The caller's discipline

- **Check the artifact, not the subagent's report**: the diff, the files, the graph nodes with their neighbourhood and the probe's exit code are checked by the caller (`verstak`, `Work goes to subagents`); owner acts, decisions and first design are not delegated.
- **No parallel writes to one place**: never run several writing doers over the same files or the same part of the graph at once.
- **What an acceptance or review brief carries**: a `verifier` brief — the claim, its canonical carrier and an executable falsifier (**reality-audit**); a `reviewer` brief — the branch against the trunk, the touched graph nodes and the request for an `INTEGRATION` report. On the tool surface, the tool's own description outranks the surface snapshot, the snapshot outranks the skill's text, a relaying bridge ranks last. Both write their evidence or report file to disk first, then the case line naming it.
- **The `worker`'s shell rule**: never pass multi-line text or text with special characters as a shell argument — write it to a file and reread it before the push.
