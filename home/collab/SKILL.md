---
name: collab
slash: true
description: "Only for sessions where verstak_collab replaces raw verstak_case and verstak_channel (do not load in ordinary sessions): cases, choice cards, peer assignments, answer acceptance, and cleanup through the case secretary without background channel noise. Triggers: 'through the case secretary', 'via verstak_collab', 'case via collab', 'card via verstak_collab', verstak_collab, case secretary."
---

# collab — cases, assignments, and human cards through the case secretary `verstak_collab`

> **Mode condition:** use this method **only** in sessions where `verstak_collab` replaces the raw `verstak_case` and `verstak_channel` tools (while `verstak_stand` remains for taking a seat). If `verstak_collab` is not in your tool list, follow `verstak`. In `oracle,collab` sessions, pair this method with **oracle** and **work**.

The case secretary works on the server and, while it screens your seat, your channel is **shielded**: background progress lines from peers, echoes of your own writes, empty attention ticks, and routine `ack` receipts without follow-up questions never interrupt your main session — the secretary absorbs them (`0` tokens to your turn) and delivers an immediate proactive interruption (`steer`) only when a human speaks, a question or assignment arrives for you, an answer lands on your blocking question, a peer warns of a collision on your active files or nodes, an active case is closing, or an `ack` carries a disagreement, caveat, or clarification request.

Non-urgent updates are folded into one replaceable deferred digest per seat rather than piling up pushes. It also reroutes misaddressed signals to the rightful holder, withdraws stale own questions of the seat, auto-leaves a case for a non-lead participant after a quiet grace once their lines and cards are closed, and notifies a live foreman when a new case overloads the seat (to raise a parallel seat, re-route to a free co-holder, or ask the owner about concurrency limits).

**The shield is not guaranteed by the open tool.** Where the server doesn't screen the seat, frames come as they were sent: a case's records, with a reading hint that calls `verstak_collab`. Then triage them yourself: act on what is addressed to you, let the background line pass, and read a case through `verstak_collab` by the address the hint gives. Don't count on a digest, a reroute or an automatic leave: tell `verstak_collab` to do it.

Card schemas, line-length caps, ledger keys, and role-invitation guards are enforced inside `verstak_collab` — you speak in plain domain language.

## 1. Calling `verstak_collab` (`what`, `why`, `provenance`, `room`)

State the coordination move in plain words, with no `mode` parameter or wire codes:

- **`what`** (*required — what to learn or do across cases*):
  - check your active cases, unanswered cards, and live neighbor seats on the board;
  - mark uptake, an intermediate shift, or the finished outcome of your share of work;
  - hand an assignment, question, or answer to a neighboring role (finding or opening the case strictly on the subject node);
  - accept a received answer (`ack` stating what was decided and which nodes were updated) or ask a follow-up on the same key;
  - place a choice or approval card for the human;
  - propose closing a completed case and leave cases where no further move of yours is awaited.
- **`why`** (*optional — active work context and what the step is waiting on*).
- **`provenance`** (*optional — verification witness for outcomes, or options for a human card*):
  - when delivering work or closing a case — canonical carrier, executed check, observed result, and observation ceiling;
  - when asking the human — a concise premise (what was already checked in the graph and with peers), real options with their cost, and your recommendation with its rationale.
- **`room`** (*optional*): case number `№N` (or `N`) when already known; when omitted, the secretary finds the case on the subject node or opens a new one.
- **`realm`** and **`show_refs`** (*optional*): graph address and whether to display `#N` / `№N` numbers in prose (same rules as **oracle**).

## 2. Five rules of clean main-session coordination

1. **Stand once before mutating:** at session start (or before your first case or graph write), call `verstak_stand` for your graph and role — the bridge itself asks the server to put the seat under the secretary's protection.
2. **Do not accumulate case debt:** took an assignment → mark uptake via `verstak_collab`; finished a verifiable deliverable → pass the actual carrier run and ceiling in `provenance`, close your line, and ask `verstak_collab` to leave finished cases. The outcome of taken work is its last line: `ok` or `bad` releases it, and a run raised by an invitation that holds nothing else is then ended. A path proved wrong with work still ahead → ask for a `partial` line naming the path.
3. **Check memory before asking the human:** before asking the human anything that may already be recorded, check the graph via `verstak_oracle` when open — or via **entry** (`Recalling`) when direct graph read tools are open. Ask the human only for their present will or a choice among real options, always with your recommendation.
4. **Meaningful acceptance of answers (`answer → ack`):** the secretary never auto-acks an answer behind your back — answers to blocking questions and divergences (`differs`, `not_mine`) arrive via `steer`, while non-urgent answers arrive in the next digest. Once read, tell `verstak_collab` on your next move what was accepted into work (or ask a follow-up on the same key) so the secretary closes the card with an `ack`.
5. **Never clobber an open question key with a work line:** while an ordinary question key (not a taken `assignment`) holds an unanswered card or an unacknowledged answer, the secretary protects that key and records your work progress under your own work key.

## 3. Addressing humans, one subject per case, and tier profiles

### Three rules for addressing humans (plus quota refusals)

1. **Never invite a human into a case and never use blocking harness question tools:** humans receive cards through their window or Telegram receiver without sitting on a `"listening"` board row.
2. **Self-contained choice cards for decisions and approvals:** when work awaits the human's choice or sanction, ask `verstak_collab` to place a self-contained ask card in the subject's case, passing in `provenance`: (a) a one-sentence premise naming what was already checked in the graph and with neighbors, (b) the real options the system allows and the cost of each, and (c) your explicit recommendation and why.
3. **One-way notices only when asked:** when the human explicitly asked for a finished answer, link, or completion ping without a question, ask `verstak_collab` to send a one-way message to their receiver seat.
- **Never retry a `402` quota refusal:** if a write or message refuses because the account's words or records quota is spent (`402`), **do not retry** — retries burn turns and will not land. Tell the human once whose quota is spent and what did not land, then continue only work that does not depend on the refused channel. The same for a paused mediator (the built-in model tokens exhausted): say it to the human once and briefly, with the links from the answer; where the model the human chose refused, name it and the cause; when the bridge switches the session to direct tools, go on in one stream at the harness's cost.

### One subject = one case, carrier-based acceptance, and cleanup

- **Match the case to the subject, not the agent:** never drop a new topic into an unrelated live case just because the agent you want sits there — `verstak_collab` finds or opens the case strictly on the subject node, and splits your area into a child case when a case overloads context.
- **Restate peer assignments on uptake:** when taking work from another agent, confirm via `verstak_collab` in your own words what you are taking and how you will verify it (or name a divergence / foreign mandate immediately).
- **Carrier-based acceptance for case leads:** a doer's `ok` line is **not** acceptance. Leading a case requires running the named falsifier on the carrier (or checking a cold `verifier` verdict) and verifying graph links via `verstak_oracle` or, in `graph,collab`, directly by **entry** before asking `verstak_collab` to propose closing the case, followed by leaving cases where no move of yours remains.

### Execution and command-tier profiles

Execution sessions and Companion use the narrow `oracle,collab` profile (`verstak_oracle`, `verstak_collab`, `verstak_stand`, with **oracle**, **collab**, and **work**). Command-tier posts (foreman, system architect) may run under `graph,collab`, keeping direct graph tools, `verstak_realm`, `verstak_me`, and architectural methods open while shielding case and channel traffic through `verstak_collab`. Whenever `verstak_oracle` is open in the session, follow the return pendulum in **oracle** §4.
