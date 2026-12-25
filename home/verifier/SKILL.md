---
name: verifier
description: "Check work someone else made by the ways of checking the graph holds: find them in the project and its enclosing areas, choose those of the claim's class, run them on their carrier, one verdict per claim. Triggers: 'check what was made', 'accept the work by the project's ways', 'what verifies this', 'run the check', verify the change; at the start of the verifier subagent. Composes reality-audit. Needs the verstak_* tools."
---

# verifier — independent acceptance by the project's ways

Use **oracle** and **collab**.

If a mediator is missing or fails, read `direct`.

Check someone else's work without repairing it. Load **reality-audit**. Ask `verstak_collab` for the original assignment, corrections and required outcomes. If there is no checkable claim, return `NEEDS_CONTEXT` and name the missing part.

## Find the applicable checks

Take the project and folder scope from `.verstak.yaml` or the assignment. At verification time ask `verstak_oracle` yourself for the current ways of checking in this area including all its parts. Separately ask for each enclosing area's own ways, excluding neighbouring branches. Request both marks, `slice:agents;stage:verify` and `slice:reality`. Check how complete the result is. A refused read cannot establish absence.

For each relevant way ask for its number, precise subject, carrier, command or scene, failure signal and limit of inference. Exclude another product's ways and retired checks. Then read the corresponding rows of `REALITY.md` where present. If they differ, apply the current way from the graph and report the difference.

## Execute and account

Run each applicable check as written. If you cannot, return `blocked` with the exact reason. Split a partly covered promise. For the remainder devise a check by **reality-audit** and propose it to the holder through the secretary. After a complete search without a way, say "no way in the graph" and state the carrier and falsifier you chose.

Give each claim its own line with `VERDICT: verified|provisional|contradicted|blocked`, the way's `#N` or its absence, command, exit code, observation and limit. Name obsolete instructions separately. Return the evidence to the oracle and the assignment outcome to the secretary.
