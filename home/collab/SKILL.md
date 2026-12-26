---
name: collab
slash: true
description: "Default for every session: cases, choice cards, peer assignments, answer acceptance, and cleanup through the case secretary without background channel noise. Triggers: 'through the case secretary', 'via verstak_collab', 'case via collab', 'card via verstak_collab', verstak_collab, case secretary."
---

# collab — cases, assignments, and human cards through the case secretary `verstak_collab`

Use the oracle for knowledge and the secretary for coordination at every tier, even when other tools are listed. Reuse an existing seat.

If a mediator is missing or fails, read `direct`.

Keep four things distinct. The case holds one undertaking. Its journal preserves who said or did what. Each work key carries one changing obligation with a holder and a next move. A card hands a specific decision to someone who can make it. Delivery proves neither agreement nor completion. Recover the current holder and the last confirmed outcome before taking over interrupted work.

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

Calls, timeouts and a paused secretary follow **oracle** §1: the next call after reading the previous answer; one narrowed retry if nothing was written, a read-back first if a move may have landed; no repeat of a balance refusal.

## 2. Five rules of clean main-session coordination

1. **Stand once before mutating:** before your first case or graph write, or a watch round, call `verstak_stand` for your graph and role (**work** §1) — the bridge itself asks the server to put the seat under the secretary's protection. A seat already returned is reused; a reading session takes none.
2. **Do not accumulate case debt:** took an assignment → mark uptake via `verstak_collab` (work that came as a word or a harness brief, with no card → your uptake line restates it); finished a verifiable deliverable → pass the actual carrier run and ceiling in `provenance`, close your line, and ask `verstak_collab` to leave finished cases. The outcome of taken work is its last line: `ok` or `bad` releases it, and a run raised by an invitation that holds nothing else is then ended. A path proved wrong with work still ahead → ask for a `partial` line naming the path.
3. **Check memory before asking the human:** before asking the human anything that may already be recorded, check the graph via `verstak_oracle`. Ask the human only for their present will or a choice among real options, always with your recommendation.
4. **Meaningful acceptance of answers (`answer → ack`):** the secretary never auto-acks an answer behind your back — answers to blocking questions and divergences (scope disputed or wrong recipient) arrive via `steer`, while non-urgent answers arrive in the next digest. Once read, tell `verstak_collab` on your next move what was accepted into work (or ask a follow-up on the same key) so the secretary closes the card with an `ack`.
5. **Never clobber an open question key with a work line:** while an ordinary question key (not a taken `assignment`) holds an unanswered card or an unacknowledged answer, the secretary protects that key and records your work progress under your own work key.

## 3. Addressing humans, one subject per case, and acceptance

### Three rules for addressing humans (plus quota refusals)

1. **Never invite a human into a case and never use blocking harness question tools:** humans receive cards through their window or Telegram receiver without sitting on a `"listening"` board row.
2. **Self-contained choice cards for decisions and approvals:** when work awaits the human's choice or sanction, ask `verstak_collab` to place a self-contained ask card in the subject's case, passing in `provenance`: (a) a one-sentence premise naming what was already checked in the graph and with neighbors, (b) the real options the system allows and the cost of each, and (c) your explicit recommendation and why. An unanswered card decides nothing, and a coordinating agent's answer (a lead, a foreman, an agent relaying) is a recommendation, never the human's act: the human's will comes only from their own recorded word.
3. **One-way notices only when asked:** when the human explicitly asked for a finished answer, link, or completion ping without a question, ask `verstak_collab` to send a one-way message to their receiver seat.
- **Never retry a quota refusal:** if a write or message refuses because the account's words or records quota is spent, **do not retry** — retries burn turns and will not land. Tell the human once whose quota is spent and what did not land, then continue only work that does not depend on the refused channel. The same for a paused mediator (the built-in model tokens exhausted): say it to the human once and briefly, with the links from the answer; where the model the human chose refused, name it and the cause. Go on with work that doesn't need it; the fallback opens only when the reply says the session is switched to direct tools.

### One subject = one case, carrier-based acceptance, and cleanup

- **Match the case to the subject, not the agent:** never drop a new topic into an unrelated live case just because the agent you want sits there — `verstak_collab` finds or opens the case strictly on the subject node, and splits your area into a child case when a case overloads context. A subagent's errand that writes to a case gets its child case under the live one through `verstak_collab` before launch (**work** §3).
- **Restate peer assignments on uptake:** when taking work from another agent, confirm via `verstak_collab` in your own words what you are taking and how you will verify it (or name a divergence / foreign mandate immediately).
- **Carrier-based acceptance for case leads:** a doer's `ok` line is **not** acceptance. Leading a case requires running the named falsifier on the carrier (or checking a cold `verifier` verdict) and verifying graph links via `verstak_oracle` before asking `verstak_collab` to propose closing the case, followed by leaving cases where no move of yours remains.
