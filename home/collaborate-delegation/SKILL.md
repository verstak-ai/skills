---
name: collaborate-delegation
description: "Reference for the collaborate, foreman, architect and code-work skills: the home set of subagent role files the bridge lays without a model pin, the ten roles and their returns, the satellite entry and the launch rules. Load when one of those skills points here; not a task of its own."
---

# Delegating to subagents — the home set of role files and their models

The bridge projects the home set of ten role files (`~/.claude/agents/*.md`, and with OpenCode configured `~/.config/opencode/agents/*.md`) deterministically, without a model reading templates:

```sh
verstak prepare --roles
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
| `ingester` | middle | the intake and weaving of a story with many doers, by **intake** and the decider's sketch, on its own satellite bridge | `STATUS:` + `NODES:` + transitions, handoffs, sources, gaps and questions of substance (≤16 lines) |
| `reviewer` | top | cold review of the diff between the base and head its brief names; only the report file may be written to disk | `STATUS:` + `NODES:` + `file:line` findings + `INTEGRATION` with each neighbour's status by **integrity** (≤16 lines) |
| `verifier` | top | cold acceptance of behaviour on its canonical carrier, by the ways of checking the graph holds (**verifier**) and **reality-audit** | `STATUS:` + one `VERDICT: verified\|provisional\|contradicted\|blocked` line per claim, with the way or its absence, command, exit code, observation and limit |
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

- For every writing or accepting role (`worker`, `designer`, `weaver`, `ingester`, `reviewer`, `verifier`, `deputy`) the brief's first line is `verstak <graph> <role> case #N from <your seat>`, in the assignment's child case (`open_room` with `parent_room`; `direct`, `Work goes to subagents`); in Claude Code no more than one writing or accepting run per role file at a time. `reader` and `recaller` take no seat and run in parallel freely.
- **The bridge didn't come up** (no `verstak_*` tools, an API 400 about `input_schema`, or `satellite_of` refused as "this bridge is a session's bridge") → the subagent uses no other bridge, calls no `verstak_stand`, `join` or `leave`, and says so on the line after `STATUS:`; the caller writes the outcome into the case itself and checks `verstak doctor` (and `verstak prepare --roles` where needed).
- An agent launched by `opencode run` from the CLI runs only with `--standalone`, or with an explicit `opencode session delete <id>` of its own run when it ends, so the seat doesn't hang after the process.

## The caller's discipline

- **Check the artifact, not the subagent's report**: the diff, the files, the graph nodes with their neighbourhood and the probe's exit code are checked by the caller (`direct`, `Work goes to subagents`); owner acts, decisions and first design are not delegated.
- **No parallel writes to one place**: never run several writing doers over the same files or the same part of the graph at once.
- **What an acceptance brief carries**, for a `verifier`: the claim and what it stands on, its canonical carrier and an executable falsifier (**reality-audit**). The verifier checks the last two against the graph's ways of checking (**verifier**) and takes from there what the brief lacks.
- **What a review brief carries**, for a `reviewer`, and nothing else:
  - the launch line, the review tier and the path for the report; the number of the change's case when the launch line names another;
  - the repository and two exact revisions, the accepted base and the head under review (`git diff <base>..<head>`); after a rebase the previous base too, so that findings already accepted are checked again;
  - references `#N` to the nodes the change closes or embodies, to the focus holon with its steward role, and to the scope of your work;
  - the way of checking `#N` for each touched claim, with its whole `REALITY.md` row where the repository keeps one;
  - the request for an `INTEGRATION` report;
  - in a tree you laid by hand, "work only there" and the edit ban.

  Your retelling, hints and conclusions stay out, your seam pairs with their outcomes among them (**integrity**).
- **Both**: on the tool surface, the tool's own description outranks the surface snapshot, the snapshot outranks the skill's text, a relaying bridge ranks last. Both write their evidence or report file to disk first, then the case line naming it.
- **The `worker`'s shell rule**: never pass multi-line text or text with special characters as a shell argument — write it to a file and reread it before the push.
