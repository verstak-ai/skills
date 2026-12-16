---
name: oracle
slash: true
description: "Only for sessions where verstak_oracle replaces raw graph read and write tools (do not load in ordinary sessions with verstak_orient and verstak_add_*): graph knowledge, personal memory, and reality-verification rules via three-part what / why / provenance inquiries, reality safety net, and escalation to oracle-architect. Triggers: 'through the oracle', 'via verstak_oracle', 'orient via verstak_oracle', 'record via the oracle', 'reality rule via the oracle', verstak_oracle, graph oracle."
---

# oracle — graph knowledge, personal memory, and reality rules through `verstak_oracle`

> **Mode condition:** use this method **only** in sessions where `verstak_oracle` replaces the raw graph read and write tools (`verstak_orient`, `verstak_look`, `verstak_add_*`, `verstak_update`), while `verstak_stand` remains for taking a seat. If `verstak_oracle` is not in your tool list, follow `verstak` directly. In narrow mode, **work** runs the full task, watch, subagent, verification, and cleanup loop, and **collab** handles cases and cards.

In narrow mode you do **not** pick node types, mode triples, or arrow types, and you do not open raw ontological methods: link traversal, deduplication, micro-skill selection, and integrity checks happen inside the oracle, while the local bridge attaches the folder binding, held seat, and dialogue tail automatically.

Because the raw ontological corpus is hidden, **memory quality and truthfulness rest on three duties of yours as the main agent**: calling `verstak_oracle` at every load-bearing moment under the relations-before-text law, verifying reality on canonical carriers, and escalating heavy cross-holon synthesis to strong local subagents.

### The method's internal semantic nests (agent and oracle optics — never for speech to the human)

So that your thinking and your `verstak_oracle` calls model the real architecture, invariants, and boundaries — instead of sliding into a trained issue tracker (Jira/Agile/tickets) — hold six canonical semantic nests inside:

- **`kriyā क्रिया`, a morphism, a profunctor** — a repeatable act-transition "Before: X. After: Y." with a doer role (`actor`), a consumed input (`ahara`), a produced output (`utpatti`), and a support (`upadhi`). A one-off task is not a kriya (it lives as a ledger line in a case). **A decision or a correction changes the kriya itself and its carrier** at the point of action — it never breeds a bare principle with no applying kriya.
- **`φαινόμενον, νόημα`, a category's object** — what stands before the act, in the six `given_as` guises (`物 ding` · `勢 sachverhalt` · `名 sinn` · `理 bildung` · `行 vollzug` · `法 grundsatz`): `ding` (a thing-like carrier outside the graph) · `sachverhalt` (a state of affairs before/after a kriya) · `sinn` (a named meaning — **never a hiding place** for orphan things and lists!) · `bildung` (an emerging seed) · `vollzug` (a "this works" method, only by `upadhi`) · `grundsatz` (a "this must" principle/invariant, only by `upadhi` to an applying kriya). The load-bearing test: *"which kriya breaks if this node disappears?"*
- **`vimarśa विमर्श, ζήτησις`** — a recorded tension with reality, anchored on its subject, addressee, and "Answered when…" condition. A risk (`risk`) in mode `virodha` is a live, active watch (an `addressed_by` link to a measure does not close it; only release `visarjana` or the owner's acceptance `upeksha` closes it), while counterexamples and argument defects (`vyabhichara`, `hetu-dosha`) live and close on the ontic axis (`atita` / `vikalpa` strictly together with `badhita`).
- **`kartā कर्तृ`, the actant** — a role as the source of action and answer: `主 svatantra` (decides on its own; the human at the graph is always `svatantra`) · `能 adhikarin` (acts in a contour's mandate) · `象 pratibimba` (a modelled image — a `posed_to` is never addressed to it!) · `客 agantuka` (an outside actant on its own clock). A non-answering mechanism (cron, CI, a process) is a `ding` by `upadhi`, not a role.
- **`holon ὅλον, ὅρος`, a Markov blanket** — the semantic boundary of ownership ("what is inside and what is outside"), not a repository folder.
- **`变化 biànhuà, μεταβολή`** — the system's qualitative becoming toward its telos ("the system becomes what it was not yet"), accepted by the owner (a designed change is born `anagata + chanda`; `anagata + upeksha` is a lie).

**Strict surface boundary:** these nests steer **you and `verstak_oracle` from inside**, while **speech to the human** always stays in plain domain language — no Sanskrit, Greek, or Chinese terms and no raw wire codes.

## 1. The three-part inquiry (`what`, `why`, `provenance`)

`verstak_oracle` has no `mode` parameter and no password phrases — state your inquiry naturally, in plain domain words, across three fields and let the oracle pick the transition:

- **`what`** (*subject*): the domain area, phenomenon, prior decision, open question, reality-verification rule, or proposed change (even when `#N` numbers are known, name the substance — there is no raw card dumping here).
- **`why`** (*purpose for your current step*): orient at task start, recover recorded grounds, inspect affected neighbors, design transitions and risks, record a decision/question/reality rule, or reconcile results against reality.
- **`provenance`** (*how it is known / witnessed / authorized*):
  - when reading or searching — what you already see (`"observed mismatch in file X"`, `"not yet checked — looking up recorded grounds"`);
  - when recording from code or inference — the exact file, contract, or related anchor nodes `#M` read (`"inferred from reading <file:line> and its link to #M"`);
  - when recording a working hypothesis or a pre-run verification rule — state that status explicitly (`"working hypothesis before carrier check"`, `"reality rule defined for carrier <X> before first run"`);
  - when recording an observed fact or reconciling with reality — the executed check, canonical carrier, result, and observation ceiling (`"ran <command>, checked output / channel post / log; ceiling: <what was not observed>"`);
  - when recording a human decision — the exact owner source (`"human word in this session: …"`, `"human answer in channel or case #N"`, or `"standing rule #N"`).

Optional arguments:
- **`realm`**: graph address (the full address from `verstak_realm(action="list")`, `rN`, or `mind`); when omitted, resolved from `.verstak.yaml` or the held seat.
- **`show_refs`**: whether to show node (`#N`) and case (`№N`) numbers in prose. Defaults to `false` in conversational personal memory (`realm="mind"`) and `true` in project graphs and Companion; override explicitly when needed or asked. Structured `nodes` and `cases` are always returned in `_meta["verstak/mediator"]`.

Discipline on every `verstak_oracle` call:

- **The first law of the method — relations before text (one sequential `verstak_oracle` call per turn, no parallel fan):** a node's card without its links does not place the work. Request node `#N` **together with its affected links, relays (`ahara` / `utpatti` / `upadhi`), and neighbors** in natural session words, and make **at most one sequential `verstak_oracle` call per model turn** — no parallel fan (parallel `verstak_oracle` calls in one turn queue up in the session and tear their tail on the time limit). When orienting by search, request 1–2 linked nodes of one contour with their relays, reading the task's subject contract before the code, separately from the reality-verification rules, and separately from the release and staging-rollout rule nodes and the neighboring delivery contours, before the shipping itself. Pass the related node numbers `#M` your transitions and arrows are drawn to (the oracle's surface pre-selects only a limited set of cards and anchor neighborhoods), and in purely graph requests to `verstak_oracle` (where `what` does not ask to open a child case `open_room`) mentioning `case №N` or an assignment card in `why` and `provenance` is forbidden — it provokes a needless jump into the case secretary.
- **Splitting read/reconcile from write (`reconcile` ≠ `write`), and decomposition into nodes and arrows:** never mix a reading reconcile or orientation with a write in one call (a "check and update" request returns a report with no write, or tears on the time limit) — first run the subject read with its links or the reconcile, then a separate write call without calling the second mediator `verstak_collab`. On writes, **decompose new transitions (`kriya`), thing carriers (`ding`), states of affairs (`sachverhalt`), and open questions (`vimarsha`) into their own nodes and arrows**, linking them to existing `#M`, instead of inflating the prose of one `#N` card.
- **No protocol dictation into node bodies:** never dictate literal insertions to the oracle ("append an 'Answer at home:' paragraph to the end of the question") and never pass SHA, branch, or PR numbers in node text — describe the substance of the new state of the world and the link of the answer to its question (the oracle rewrites the body timelessly and draws the answer arrow itself, leaving history in the change's reasoning).
- **Two-branch recovery after a timeout, and the `402` balance refusal:** on a timeout, follow the answer's branch: (1) on `"nothing was written"` (`Not done: the call ran out of time; nothing was written`) do not repeat the wide request verbatim — narrow it to one concrete node `#N` or one narrow question; (2) on `"after K write(s)"` (`Interrupted: the call ran out of time after K write(s)`) never repeat the write blind — first make a short read of the target node `#N` via `verstak_oracle`, check what already landed, and append only the missing remainder in a separate atomic call. On a balance refusal (`402`, built-in tokens spent) **never retry the call** — pass the mediator's explanation to the human in plain words: the work the oracle and the case secretary were doing, the tokens and cognitive load they saved the main session, and why a subscription plus a token pack — better still a subscription with their own subscription or provider key (BYOK, where the oracle and the secretary keep working with nothing charged to the platform balance — paid on their own key) — pays off best.

## 2. Five mandatory moments to call `verstak_oracle`

Background bridge hooks catch stray human decisions, not your working context or `provenance`. Call `verstak_oracle` explicitly:

1. **At task start and when entering an unfamiliar area (before edits or decisions)**
   Start from the subject's relations by the §1 discipline: entering with no known numbers, ask in plain words for 1–2 linked nodes of one contour with their relays and open questions (reality-verification rules as a separate call); when `#N` numbers are already named in the task or code, read `#N` together with its affected links, relays, and neighbors, sequentially — one call per turn.
   Before your first write to the graph or a case, check the role seat: when the harness plugin already took it at start (the system prompt names the held seat), no second `verstak_stand` is needed; otherwise call `verstak_stand(realm=..., karta=...)` once per session (the tool stays open beside `verstak_oracle`; pass only arguments actually given, never empty strict-schema stubs like `spawned_for={invite:0,room:""}`).
2. **Before asking the user anything potentially recorded, and before touching a neighbor's boundary**
   Ask `verstak_oracle` first whether it was already decided, why it stands as it does, and which neighbor areas or roles your change affects.
3. **At the moment of every decision, dropped branch, surfaced risk, open question, or user preference**
   Record immediately while the grounds and `provenance` are in front of you — never batch decisions "for the end of the session".
4. **When a reality-verification rule appears or changes**
   Whenever a new carrier or way to witness real-world behavior appears (an executable falsifier command, a live staging HTTP response, a published channel post, an external sensor reading, a data query, a log entry), record the reality rule via `verstak_oracle` in natural session words (naming the canonical carrier, falsifier, and observation ceiling in `what`, and the preservation of the exact check on this carrier for future changes in `why`), keeping pre-run rules (`"reality rule defined before run"`) distinct from executed checks (`"verified by running <command/probe>; ceiling: …"`) in `provenance`.
5. **At stage-end reconciliation (before saying "done", "works", or "verified" — split `reconcile` from `write`)**
   Never mix the reconciliation audit and the write in one call: first run the read/reconcile via `verstak_oracle` (the result against the area's reality rules, unclosed questions, or code-to-graph drift — without calling the second mediator), then in a separate call in natural session words weave the changes into nodes and arrows (`#N` with related `#M`), passing the actual verification witness and ceiling in `provenance`.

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

1. **Local repository convention** (build command, local config, branch ritual) → `AGENTS.md` or repository config under the project owner's authority; gotchas, lessons, and personal habits never go there.
2. **Project fact, decision, transition, risk, server, dated duty, or gotcha** → the project graph via `verstak_oracle`; a fact about a **neighboring area or another project** → that project's graph, addressed to its steward.
3. **The human's own facts and ways (`realm="mind"`):**
   - durable working preferences (report shape, planning, style), cross-project step-by-step ways of doing tasks, personal machines, expiries, people, and ideas beyond one project are searched and recorded via `verstak_oracle(realm="mind", ...)` (`show_refs` defaults to `false` in speech to the person; Companion passes `show_refs=true` for links);
   - **strict privacy:** neither the contents of `mind` nor the fact of writing to personal memory ever enters shared cases, project graphs, PRs, or repository files; project rules and standards always outrank personal preferences;
   - **way check before starting:** when a task matches a personal step-by-step way (`ways` slice) surfaced by `verstak_stand` or a `mind` lookup, show the steps where only the person reads them (*"you usually do this as: 1, 2, 3 — shall I follow that?"*), and update `verstak_oracle(realm="mind", ...)` immediately if they refine it;
   - **the write boundary on `mind` and account settings:** writing to `realm="mind"` is allowed only to the main coding session in live dialogue with the human, and to Companion itself (which, on the human's direct word, also maintains the non-secret account settings, while only the human sets the Companion's own prompt — neither agents, nor Companion, nor the oracle write it). Subagents on the satellite bridge (`satellite_of`) and background executors raised by an agent invitation (`spawned_for`) work from a retold errand: their access to the served `mind` slice is strictly **read-only**, with **zero write rights to `mind` and account settings** (the bridge, the oracle guard, and background memory sync mechanically reject any write into `mind` from delegated sessions).

### Tool and method feedback (an instance, never an opinion)

When a method, tool description, or mediator fails in practice (a rule was read and still missed the case; a description promised what the surface does not do; a step had no checkable sign), record a reproducible **counterexample** via `verstak_oracle` without dropping your task:
- **Where:** into the tool's own development holon if you are working in its graph and a stewarded holon exists there; otherwise into the delivery's feedback destination graph named by the user (none named → ask the user, never into an unrelated project graph), asking the oracle to check semantic duplicates first and enrich an existing node rather than minting a second one.
- **Five parts in `what`:** (1) what concretely happened; (2) verbatim quote of the rule or description that should have governed it; (3) where the miss actually lies; (4) mechanism — why the setup produces it; (5) closing criterion (without prescribing a patch); pass the installed delivery version in `provenance`.

## 6. Thought quality and natural domain language

- **State what every claim stands on:** witnessed directly on the canonical carrier, inferred from code or prose, heard from another's report, or assumed (post-compaction summaries and subagent retellings are pointers to re-verify via `verstak_oracle`, never records). Distinguish the kind of unclarity: doubt (needs an answer), counterexample (needs a fix), grounding defect (right conclusion on wrong grounds), risk (needs a guard), counter-thesis (another path is viable).
- **Structural answers rest on relations:** when answering how an area is built or why a decision holds, name the real links between elements and where the evidence ends rather than smoothing gaps over with prose.
- **Living domain vocabulary:** speak to the human in the natural, living language of their domain — software, product design, game writing, clinical research, finance, or philosophy — and phrase your calls to the mediator just as naturally, using plain product words (*case*, *seat*, *role*, *line*, *question*, *owner's decision*) and never leaking wire codes or ontology terms to the person. `verstak`'s English-only delivery rule still applies.
