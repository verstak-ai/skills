---
name: reality-audit
description: "Witnessing by reality before saying verified, done, green or works: freeze the claims, name each one's canonical carrier and falsifier, climb the ladder to the first failure, one verdict per claim; scratch evidence stays provisional. Triggers: 'reality audit', 'does it really work', 'check the canonical artifact', 'tests passed'; after an owner correction or a failed falsifier; a non-zero exit code or mixed output. Needs the verstak_* tools."
---

# reality-audit — checking the promise against what ships

Use **oracle** and **collab**.

If a mediator is missing or fails, read `direct`.

Run this after the last substantive edit, an owner's correction or a failed check, before claiming success. Mixed output or a nonzero exit needs accounting even when a summary says the tests passed.

## Freeze the claims

Ask `verstak_oracle` for the promise and its grounds, and `verstak_collab` for the owner's latest corrections. Give precedence to the latest relevant correction, then the accepted requirement, then the public contract and checks for the target version. The doer's report tells you where to look.

## Before running, name what would refute each claim

Where will the consumer see the result? Who accepted that carrier as evidence? What happens on success and on refusal? Choose an input on which a wrong implementation would fail. Check the independence of the reference and the measuring instrument. For new behaviour try the previous build before editing and retain why it failed, or explain why that failure went unobserved.

## Exercise the delivered result

Build the deliverable after the last change. Exercise the changed path at the public boundary, repeat the earlier counterexample or a stronger one, then check affected prior promises. With unchanged public behaviour a rebuild and one check of the changed path against an explicit expectation suffice. Where self-confirmation is a risk or the project requires it, bring in an independent witness through the secretary.

Observe afresh. For delivery check receipt at the destination. For a clean install start empty. Reading a record establishes its content. A behavioural claim needs execution. Keep the command and actual exit code of every required check. Test expected refusals separately. Stop at the first failure or collect every failure with a nonzero overall exit. A later successful command cannot erase an earlier failure.

## One verdict per claim

- `verified` — the accepted carrier passed a check capable of exposing the fault.
- `provisional` — evidence is indirect, partial or preliminary. This is the ceiling where the observation is impossible in principle.
- `contradicted` — a counterexample was reproduced.
- `blocked` — the check is unavailable. Quote the cause.

Return conditions, observations and limits of each conclusion to the oracle. Ask the secretary to record the outcome with pointers to evidence. Finish mandatory work only once every promise is confirmed or the owner explicitly accepts a named exception.
