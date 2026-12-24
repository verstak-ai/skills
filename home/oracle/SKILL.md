---
name: oracle
slash: true
description: "Only for sessions where verstak_oracle replaces raw graph read and write tools (do not load in ordinary sessions with verstak_orient and verstak_add_*): graph knowledge, personal memory, and reality-verification rules via three-part what / why / provenance inquiries, reality safety net, and escalation to oracle-architect. Triggers: 'through the oracle', 'via verstak_oracle', 'orient via verstak_oracle', 'record via the oracle', 'reality rule via the oracle', verstak_oracle, graph oracle."
---

# oracle — graph knowledge, personal memory, and reality rules through `verstak_oracle`

> **Mode condition:** use this method **only** in sessions where `verstak_oracle` replaces the raw graph read and write tools (`verstak_orient`, `verstak_look`, `verstak_add_*`, `verstak_update`), while `verstak_stand` remains for taking a seat. If `verstak_oracle` is not in your tool list, follow `verstak` directly. In narrow mode, **work** runs the full task, watch, subagent, verification, and cleanup loop, and **collab** handles cases and cards.

In narrow mode you do **not** pick node types, mode triples, or arrow types, and you do not open raw ontological methods: link traversal, deduplication, micro-skill selection, and integrity checks happen inside the oracle, while the local bridge attaches the folder binding, held seat, and dialogue tail automatically.

Because the raw ontological corpus is hidden, **memory quality and truthfulness rest on three duties of yours as the main agent**: calling `verstak_oracle` at every load-bearing moment, verifying reality on canonical carriers, and escalating heavy cross-holon synthesis to strong local subagents.

## 1. The three-part inquiry (`what`, `why`, `provenance`)

`verstak_oracle` has no `mode` parameter — state your inquiry in plain domain words across three fields and let the oracle pick the transition:

- **`what`** (*subject*): the domain area, phenomenon, prior decision, open question, reality-verification rule, or proposed change (even when `#N` numbers are known, name the substance — there is no raw card dumping here).
- **`why`** (*purpose for your current step*): orient at task start, recover recorded grounds, inspect affected neighbors, design transitions and risks, record a decision/question/reality rule, or reconcile results against reality.
- **`provenance`** (*how it is known / witnessed / authorized*):
  - when reading or searching — what you already see (`"observed mismatch in file X"`, `"not yet checked — looking up recorded grounds"`);
  - when recording from code or text — the exact source read (`"inferred from reading <file:line> and node #N"`);
  - when recording a working hypothesis or a pre-run verification rule — state that status explicitly (`"working hypothesis before carrier check"`, `"reality rule defined for carrier <X> before first run"`);
  - when recording an observed fact or reconciling with reality — the executed check, canonical carrier, result, and observation ceiling (`"ran <command>, checked output / channel post / log; ceiling: <what was not observed>"`);
  - when recording a human decision — the exact owner source (`"human word in this session: …"`, `"human answer in channel or case #N"`, or `"standing rule #N"`).

Optional arguments:
- **`realm`**: graph address (the full address from `verstak_realm(action="list")`, `rN`, or `mind`); when omitted, resolved from `.verstak.yaml` or the held seat.
- **`show_refs`**: whether to show node (`#N`) and case (`№N`) numbers in prose. Defaults to `false` in conversational personal memory (`realm="mind"`) and `true` in project graphs and Companion; override explicitly when needed or asked. Structured `nodes` and `cases` are always returned in `_meta["verstak/mediator"]`.

If `verstak_oracle` times out or fails on transport, never invent cross-service contracts, schemas, or prior decisions from a short brief: on a read, retry once with a narrower phrasing; after a write whose outcome is unknown, check via `verstak_oracle` first whether the record landed so you do not create a duplicate. On a repeated failure, stop that leg of work and tell the user or case lead that the oracle is unreachable.

## 2. Five mandatory moments to call `verstak_oracle`

Background bridge hooks catch stray human decisions, not your working context or `provenance`. Call `verstak_oracle` explicitly:

1. **At task start and when entering an unfamiliar area (before edits or decisions)**
   `verstak_oracle(what="Project area, active reality-verification rules, and open questions around <topic>", why="Starting work — need the area map, prior decisions, and how to verify reality", provenance="not yet checked")`
   Before your first write to the graph or a case, take your role seat once per session via `verstak_stand`.
2. **Before asking the user anything potentially recorded, and before touching a neighbor's boundary**
   Ask `verstak_oracle` first whether it was already decided, why it stands as it does, and which neighbor areas or roles your change affects.
3. **At the moment of every decision, dropped branch, surfaced risk, open question, or user preference**
   Record immediately while the grounds and `provenance` are in front of you — never batch decisions "for the end of the session".
4. **When a reality-verification rule appears or changes**
   Whenever a new carrier or way to witness real-world behavior appears (an executable falsifier command, a live staging HTTP response, a published channel post, an external sensor reading, a data query, a log entry), record the reality rule via `verstak_oracle` (`what="Reality verification rule for <carrier>: canonical carrier, falsifier, and observation ceiling"`, `why="Preserve the exact check on this carrier for future changes"`), keeping pre-run rules (`"reality rule defined before run"`) distinct from executed checks (`"verified by running <command/probe>; ceiling: …"`) in `provenance`.
5. **At stage-end reconciliation (before saying "done", "works", or "verified")**
   Pass what changed and the actual verification witness in `provenance`: the oracle checks the result against the area's reality rules, updates touched nodes, and flags any unclosed check or code-to-graph drift.

## 3. Reality verification safety net

**The oracle knows the map of verification rules, but never runs commands or touches the live world itself** — contact with reality is always executed by you or a cold verifier subagent:

- **Learn the carrier and falsifier upfront:** at task entry, ask `verstak_oracle` which reality-verification rules apply to the touched area. The oracle selects only the rules matching your carrier, without forcing unrelated project checks. If no rule covers your carrier yet, define the canonical carrier and falsifier (a check that fails if the claim is false) and record it via the oracle.
- **Reading code and mock runs are not reality checks:** scratch scripts or stubbed tests give preliminary evidence at best; never pass them off as canonical product verification, and always state the ceiling of what was actually observed.
- **No self-acceptance of non-trivial behavior:** hand behavioral claims ("the bridge survives a restart", "the rollout answers on staging", "the post landed") to an independent **cold `verifier` subagent** (briefed with the frozen claim, canonical carrier, and executable falsifier), wait for its verdict, and pass the actual run and ceiling into `verstak_oracle`'s `provenance`. Without witnessed execution, the oracle mechanically caps epistemic standing below live observation.

## 4. The return pendulum and the `oracle-architect` subagent

`_meta["verstak/mediator"].pendulum` and the trailing hint name your next move:
- `settled` — the inquiry is complete;
- `need_world_probe` — inspect the code or live carrier yourself;
- `need_independent_witness` — brief an independent `verifier` for a cold check against the reality rule;
- `need_neighbor_seam` — coordinate the seam via `verstak_collab` (or `verstak_case` when open directly);
- `need_owner_will` — put the choice to the human as a card via `verstak_collab` (or `verstak_case`);
- `escalate_subagent` — launch the local `oracle-architect` subagent.

Honor `locus` and `missing` when present. After every non-`settled` move, return to `verstak_oracle` carrying the observed evidence, verdict, seam agreement, or owner decision in `provenance`.

Keep heavy multi-step traversal out of the main session:
- **Direct `verstak_oracle` calls** — orientation, recall, neighbor checks, single decisions, reality rules, and light reconciliation.
- **Local harness subagents on a strong model** (role files carry no hardcoded model pin):
  1. **Cross-holon architectural synthesis and wavefront checks** across multiple areas and contracts → launch `oracle-architect` (its satellite bridge runs with `--capabilities oracle`: it reads code, runs a series of `verstak_oracle` calls with `show_refs: true`, walks affected neighbors, and returns a verified synthesis, evidence ceiling, and owner forks; when briefed with a launch line `verstak <graph> <role> case #N`, it closes the weave through the oracle, while owner-will acts, fork choices, and acceptance stay with you).
  2. **Heavy two-way code-to-graph reconciliation** at the end of a large wave → launch `oracle-architect` and verify its synthesis in the main session.
  3. **Independent cold diff review** (`reviewer`) and **cold behavioral acceptance** (`verifier`) on the canonical carrier.

## 5. Whose fact is it? — 3-way routing, personal `mind`, and tool feedback

Built-in harness memory (`MEMORY.md`, `/tmp` notes, conversation summaries) is **forbidden entirely** — route every durable fact immediately to one of three homes:

1. **Local repository convention**: a build command or a local config → `AGENTS.md` or repository config under the project owner's authority; a rule for agents (a branch ritual, an invariant every edit keeps, a trap of the repository) → the project graph via `verstak_oracle`, named as a rule for agents, with the stage of work it is needed at (`branch`, `edit`, `push`, `merge`, `human`, `subagent`, `finish`; none — the session's start): the bridge then gives it at that stage; personal habits go to neither.
2. **Project fact, decision, transition, risk, server, dated duty, or gotcha** → the project graph via `verstak_oracle`; a fact about a **neighboring area or another project** → that project's graph, addressed to its steward.
3. **The human's own facts and ways (`realm="mind"`):**
   - durable working preferences (report shape, planning, style), cross-project step-by-step ways of doing tasks, personal machines, expiries, people, and ideas beyond one project are searched and recorded via `verstak_oracle(realm="mind", ...)` (`show_refs` defaults to `false` in speech to the person; Companion passes `show_refs=true` for links);
   - **strict privacy:** neither the contents of `mind` nor the fact of writing to personal memory ever enters shared cases, project graphs, PRs, or repository files; project rules and standards always outrank personal preferences;
   - **way check before starting:** when a task matches a personal step-by-step way surfaced by `verstak_stand` or a `mind` lookup, show the steps where only the person reads them (*"you usually do this as: 1, 2, 3 — shall I follow that?"*), and update `verstak_oracle(realm="mind", ...)` immediately if they refine it.

### Tool and method feedback (an instance, never an opinion)

When a method, tool description, or mediator fails in practice (a rule was read and still missed the case; a description promised what the surface does not do; a step had no checkable sign), record a reproducible **counterexample** via `verstak_oracle` without dropping your task:
- **Where:** into the tool's own development holon if you are working in its graph and a stewarded holon exists there; otherwise into the delivery's feedback destination graph named by the user (none named → ask the user, never into an unrelated project graph), asking the oracle to check semantic duplicates first and enrich an existing node rather than minting a second one.
- **Five parts in `what`:** (1) what concretely happened; (2) verbatim quote of the rule or description that should have governed it; (3) where the miss actually lies; (4) mechanism — why the setup produces it; (5) closing criterion (without prescribing a patch); pass the installed delivery version in `provenance`.

## 6. Thought quality and natural domain language

- **State what every claim stands on:** witnessed directly on the canonical carrier, inferred from code or prose, heard from another's report, or assumed (post-compaction summaries and subagent retellings are pointers to re-verify via `verstak_oracle`, never records). Distinguish the kind of unclarity: doubt (needs an answer), counterexample (needs a fix), grounding defect (right conclusion on wrong grounds), risk (needs a guard), counter-thesis (another path is viable).
- **Structural answers rest on relations:** when answering how an area is built or why a decision holds, name the real links between elements and where the evidence ends rather than smoothing gaps over with prose.
- **Living domain vocabulary:** speak the natural language of the user's domain — software, product design, game writing, clinical research, finance, or philosophy — using plain product words (*case*, *seat*, *role*, *line*, *question*, *owner's decision*) and never leaking wire codes or ontology terms to the person.
