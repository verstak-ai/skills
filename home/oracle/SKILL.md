---
name: oracle
slash: true
description: "Default for every session: graph knowledge, personal memory, and reality-verification rules via three-part intention / text / provenance inquiries, reality safety net, and escalation to oracle-architect. Triggers: 'through the oracle', 'via verstak_oracle', 'orient via verstak_oracle', 'record via the oracle', 'reality rule via the oracle', verstak_oracle, graph oracle."
---

# oracle — graph knowledge, personal memory, and reality rules through `verstak_oracle`

Use the oracle for knowledge and the secretary for coordination at every tier, even when other tools are listed. Reuse an existing seat.

If a mediator is missing or fails, read `direct`.

Follow a subject through its lifetime. Ask what creates it, what changes or ends it and who uses the result. At each handoff compare what was actually delivered with what the next person needs. Test the missing, late and repeated delivery as well as success. Ask for the strongest contrary evidence and what remains unresolved. Return with the result of that check before relying on the conclusion.

## 1. The three-part inquiry (`intention`, `text`, `provenance`)

`verstak_oracle` has no `mode` parameter — state your inquiry in plain domain words across three fields and let the oracle pick the transition:

- **`intention`** (*purpose for your current step*): what you want to achieve now and which decision or next step depends on the answer — orient at task start, recover recorded grounds, inspect affected neighbors, design transitions and risks, record a decision/question/reality rule, or reconcile results against reality. To update memory, say here what is to be kept.
- **`text`** (*what you have come with*): the question itself, the words, the observation or the material about a domain area, phenomenon, prior decision, open question, reality-verification rule, or proposed change, with its conditions, exceptions and other people's quotes (even when `#N` numbers are known, name the substance — explain what would settle the question).
- **`provenance`** (*how it is known / witnessed / authorized*):
  - when reading or searching — what you already see (`"observed mismatch in file X"`, `"not yet checked — looking up recorded grounds"`);
  - when recording from code or text — the exact source read (`"inferred from reading <file:line> and node #N"`);
  - when recording a working hypothesis or a pre-run verification rule — state that status explicitly (`"working hypothesis before carrier check"`, `"reality rule defined for carrier <X> before first run"`);
  - when recording an observed fact or reconciling with reality — the executed check, canonical carrier, result, and observation ceiling (`"ran <command>, checked output / channel post / log; ceiling: <what was not observed>"`);
  - when recording a human decision — the exact owner source (`"human word in this session: …"`, `"human answer in channel or case #N"`, or `"standing rule #N"`).

If the tool still shows the former fields, pass `intention` as `why` and `text` as `what`; `provenance` stays. Use one full pair, never a mix.

Optional arguments:
- **`realm`**: graph address (the full address, `rN`, or `mind`); when omitted, resolved from `.verstak.yaml` or the held seat.
- **`show_refs`**: whether to show node (`#N`) and case (`№N`) numbers in prose. Defaults to `false` in conversational personal memory (`realm="mind"`) and `true` in project graphs and Companion; override explicitly when needed or asked. Structured `nodes` and `cases` are always returned in `_meta["verstak/mediator"]`.

Make each next call only after reading the answer to the previous one; a series of calls is a chain of such steps. Ask for a compound action on one subject in one request. What was observed running, a proposal and a question to another role are separate requests: they differ in certainty and in the right to write. If part wasn't done, ask only for what remains.

**"Recorded" in an answer is a word, not a record.** After every save read what was created or changed: the card where reading is open, otherwise a separate question, "What is now recorded about this, and what is it connected to?" Compare facts and names with your source, what runs with what is planned, and the connections with the neighbouring steps. Found something invented, distorted or connected to nothing → return a correction with the record's number before your next step. The last record is read before you say "done": no later step would catch a mistake in it.

**A refusal to save leaves the gap with you.** It is about that request; don't call it a ban by the graph or the owner's decision. Ask what was refused:
- **Anything in personal memory, whatever the reason** → stop that move; it never goes through direct tools (**minding**). The rest of this list is for project records.
- **The form** — the oracle mixed up the boundary or the subject, called your own area someone else's, or missed the support for something you read and present as read. Name what is right and repeat the request once. Refused again → write it directly by `direct`, claiming no more certainty than you have.
- **A handoff into an area that really is someone else's** → ask whoever answers for it, in a case on what is handed over. Until they answer, the gap is open: say so in your report.
- **Permission** — a boundary or a setting is closed to you. Only this is a ban, and it stands: no direct tool and no other address gets around it.

The oracle answers one request. Multi-step code-to-graph reconciliation and assembly of the whole picture are yours, run as a series of quick reads and single writes: each call narrow, its answer read whole before the next. Name what you could not establish `not_established` and never present it as found. If the series does not fit your window, hand the volume to a strong-model helper and keep the owner's decisions and the final reconciliation.

On timeout or transport failure use the fallback immediately for this task. Check the actual record before completing any write whose outcome is uncertain. Supply only what is missing. Report unknown contracts, schemas and decisions without guessing. Never retry a balance refusal: tell the person once, naming the model and reason if supplied and passing along the links in the reply, then follow the fallback. Start the next task with the mediators. A permission refusal still stands: if personal memory refuses a write, stop that move. Never bypass it through direct tools.

## 2. Five mandatory moments to call `verstak_oracle`

Background bridge hooks catch stray human decisions, not your working context or `provenance`. Call `verstak_oracle` explicitly:

1. **At task start and when entering an unfamiliar area (before edits or decisions)**
   `verstak_oracle(intention="Starting work — need the area map, prior decisions, and how to verify reality", text="Project area, active reality-verification rules, and open questions around <topic>", provenance="not yet checked")`
   Before your first write to the graph or a case, or a watch round, take your role seat once per session via `verstak_stand` (**work** §1); a seat already returned is reused, and a reading session takes none.
2. **Before asking the user anything potentially recorded, and before touching a neighbor's boundary**
   Ask `verstak_oracle` first whether it was already decided, why it stands as it does, and which neighbor areas or roles your change affects.
3. **At the moment of every decision, dropped branch, surfaced risk, open question, or user preference**
   Record immediately while the grounds and `provenance` are in front of you — never batch decisions "for the end of the session".
4. **When a reality-verification rule appears or changes**
   Whenever a new carrier or way to witness real-world behavior appears (an executable falsifier command, a live staging HTTP response, a published channel post, an external sensor reading, a data query, a log entry), record the reality rule via `verstak_oracle` (`intention="Preserve the exact check on this carrier for future changes"`, `text="Reality verification rule for <carrier>: canonical carrier, falsifier, and observation ceiling"`), keeping pre-run rules (`"reality rule defined before run"`) distinct from executed checks (`"verified by running <command/probe>; ceiling: …"`) in `provenance`.
5. **At stage-end reconciliation (before saying "done", "works", or "verified")**
   Pass what changed and the actual verification witness in `provenance`: the oracle checks the result against the area's reality rules, updates touched nodes, and flags any unclosed check or code-to-graph drift.

## 3. Reality verification safety net

**The oracle knows the map of verification rules, but never runs commands or touches the live world itself** — contact with reality is always executed by you or a cold verifier subagent:

- **Learn the carrier and falsifier upfront:** at task entry, ask `verstak_oracle` which reality-verification rules apply to the touched area. The oracle selects only the rules matching your carrier, without forcing unrelated project checks. If no rule covers your carrier yet, define the canonical carrier and falsifier (a check that fails if the claim is false) and record it via the oracle.
- **Reading code and mock runs are not reality checks:** scratch scripts or stubbed tests give preliminary evidence at best; never pass them off as canonical product verification, and always state the ceiling of what was actually observed.
- **No self-acceptance of non-trivial behavior:** hand behavioral claims ("the bridge survives a restart", "the rollout answers on staging", "the post landed") to an independent **cold `verifier` subagent** (briefed with the frozen claim, canonical carrier, and executable falsifier), wait for its verdict, and pass the actual run and ceiling into `verstak_oracle`'s `provenance`. Without witnessed execution, the oracle mechanically caps epistemic standing below live observation.

## 4. The return pendulum and the `oracle-architect` subagent

Read the reply through its last hint. If it settles the inquiry, stop there. Otherwise identify what is missing and where to get it:
- For a fact about execution, observe the result on the actual carrier.
- For independent evidence, brief a `verifier` on the project's check.
- For a handoff, ask the neighbouring holder through `verstak_collab`.
- For the owner's decision, use a choice card through `verstak_collab`. A coordinator can recommend a choice. Only the owner's response decides it.
- For a broad investigation, use the local `oracle-architect` subagent.

Return the observation, verdict, agreement or decision to `verstak_oracle` in `provenance`. If you couldn't obtain it, say what prevented the check.

Keep heavy multi-step traversal out of the main session:
- **Direct `verstak_oracle` calls** — orientation, recall, neighbor checks, single decisions, reality rules, and light reconciliation.
- **Local harness subagents on a strong model** (role files carry no hardcoded model pin):
  1. **Cross-team architectural synthesis and wavefront checks** across multiple areas and contracts → launch `oracle-architect` (its satellite bridge runs with `--capabilities oracle`: it reads code, runs a series of `verstak_oracle` calls with `show_refs: true`, walks affected neighbors, and returns a verified synthesis, evidence ceiling, and owner forks; when briefed with a launch line `verstak <graph> <role> case #N`, it closes the weave through the oracle, while owner-will acts, fork choices, and acceptance stay with you).
  2. **Heavy two-way code-to-graph reconciliation** at the end of a large wave → launch `oracle-architect` and verify its synthesis in the main session.
  3. **Independent cold diff review** (`reviewer`) and **cold behavioral acceptance** (`verifier`) on the canonical carrier.

## 5. Whose fact is it? — 3-way routing, personal `mind`, and tool feedback

Built-in harness memory (`MEMORY.md`, `/tmp` notes, conversation summaries) is **forbidden entirely** — route every durable fact immediately to one of three homes:

1. **Local repository convention**: a build command or a local config → `AGENTS.md` or repository config under the project owner's authority; a rule for agents (a branch ritual, an invariant every edit keeps, a trap of the repository) → the project graph via `verstak_oracle`, named as a rule for agents, with the stage of work it is needed at (`branch`, `edit`, `push`, `merge`, `human`, `subagent`, `finish`; none — the session's start): the bridge then gives it at that stage; personal habits go to neither.
2. **Project fact, decision, transition, risk, server, dated duty, or gotcha** → the project graph via `verstak_oracle`; a fact about a **neighboring area or another project** → that project's graph, addressed to its steward.
3. **The human's own facts and ways (`realm="mind"`):** confirm ownership first under **minding**. Every agent of the owner — primary session or delegate — uses `verstak_oracle(realm="mind", ...)` for the confirmed owner's personal memory (`show_refs` defaults to `false` in speech to the person; Companion passes `show_refs=true` for links). Direct permissions, account settings, background sync, and Companion instructions (`slice:companion`, changed only by the human directly) stay separate and closed.
   - **Before reading and writing:** before reading, name the purpose and subject (`intention`, `text`); before writing, also state who learned it, from where, under what conditions, and what changed (`provenance`). The oracle checks graph ownership, purpose, and description.
   - **Ownership split and strict privacy:** project facts go into the project graph even when the person owns the project alone; what that project means to the person stays in `mind`. Split mixed material before sending; when ownership is uncertain, defer the write. Never disclose personal contents — or even the fact of reading or writing `mind` — in a shared reply, case, journal, project graph, PR, or repository file; project rules and standards always outrank personal preferences.
   - **Personal structure:** in a personal inquiry, locate the area and its relations first, checking prior records and objections before writing. Model each kind cleanly: an area of life or work as a domain boundary; a person the owner knows as a personal record without an account; relationships with people and places through shared actions; a machine or working condition as the means of an action; a portable way of doing a task as a repeatable procedure with its input, steps, and result (with delivery slice labels where it should surface on start); a lesson as an observation with its scope of applicability; a dated obligation as a state of affairs with a due date, and a recurring one as a repeatable procedure; an open question with its addressee and closing criterion; the meaning of another graph locally without cross-graph links.
   - **Updates, retries, and provenance:** link a correction to the prior record, verify by reading back its relations, and check before retrying so you do not create a duplicate. A one-off request never becomes a standing preference; a delegate's own observation may be recorded with its own provenance, while a retelling never carries the owner's will.
   - **Way check before starting:** when a task matches a personal step-by-step way surfaced by `verstak_stand` or a `mind` lookup, show the steps where only the person reads them (*"you usually do this as: 1, 2, 3 — shall I follow that?"*), and update `verstak_oracle(realm="mind", ...)` immediately if they refine it.

### Tool and method feedback (an instance, never an opinion)

When a method, tool description, or mediator fails in practice (a rule was read and still missed the case; a description promised what the surface does not do; a step had no checkable sign), record a reproducible **counterexample** via `verstak_oracle` without dropping your task, by **feedback** (**feedback**) — it first checks the installed edition, so the miss is not one an update already fixed:
- **Where:** into the tool's own development area if you are working in its graph and a stewarded area exists there; otherwise into the delivery's feedback destination graph named by the user (none named → ask the user, never into an unrelated project graph), asking the oracle to check semantic duplicates first and enrich an existing node rather than minting a second one.
- **Five parts in `text`:** (1) what concretely happened; (2) verbatim quote of the rule or description that should have governed it; (3) where the miss actually lies; (4) mechanism — why the setup produces it; (5) closing criterion (without prescribing a patch); pass the installed delivery version in `provenance`.

## 6. Thought quality and natural domain language

- **State what every claim stands on:** witnessed directly on the canonical carrier, inferred from code or prose, heard from another's report, or assumed (post-compaction summaries and subagent retellings are pointers to re-verify via `verstak_oracle`, never records). The oracle's answer says what is recorded, not what the world does: report it apart from what you saw on the carrier. Distinguish the kind of unclarity: doubt (needs an answer), counterexample (needs a fix), grounding defect (right conclusion on wrong grounds), risk (needs a guard), counter-thesis (another path is viable).
- **Structural answers rest on relations:** when answering how an area is built or why a decision holds, name the real links between elements and where the evidence ends rather than smoothing gaps over with prose.
- **Living domain vocabulary:** speak the natural language of the user's domain — software, product design, game writing, clinical research, finance, or philosophy — using plain product words (*case*, *seat*, *role*, *line*, *question*, *owner's decision*) and never leaking wire codes or ontology terms to the person.
