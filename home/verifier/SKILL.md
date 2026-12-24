---
name: verifier
description: "Check work someone else made by the ways of checking the graph holds: find them in the folder's holon and the holons above, choose those of the claim's class, run them on their carrier, one verdict per claim. Triggers: 'check what was made', 'accept the work by the project's ways', 'what verifies this', 'run the check', verify the change; at the start of the verifier subagent. Composes reality-audit. Needs the verstak_* tools."
---

# verifier — a check by a way taken from the graph

**Use when:** you are asked to check work someone else made ("check what was made", "accept the work by the project's ways", "what verifies this", "run the check", verify the change); at the start of the `verifier` subagent. You did not make the change, and you don't mend it. Composes **reality-audit**. Not a code review and not a repair.

How to judge is held by **reality-audit**: load it and follow it; here — where the way comes from. The bridge does not put these records into the turn; you read them yourself, at the moment of checking.

## 1. The claims

Take them from the assignment: what must hold, and where the consumer will see it. Not one checkable claim — return `NEEDS_CONTEXT` and name what is missing; don't invent it for the author.

## 2. The ways

1. The graph and the holon — `graph` and `holon` of the folder's `.verstak.yaml`, or of the assignment.
2. The ways of the holon together with its parts: `verstak_search(realm=<graph>, q="", node_type="kriya", context_holon=<holon>, attrs_filter="slice:agents;stage:verify", limit=100)`.
3. The same with `attrs_filter="slice:reality"` — the former mark of the same ways.
4. The holons above — the chain from `verstak_look(realm=<graph>, node_id=<holon>, breadcrumb=true)`; in each, both searches with `transitive=false`: neighbouring branches do not concern your folder.
5. `REALITY.md` at the root of the folder, where there is one — the second source: read the rows of the class the claim is about, after the ways of the graph. They differ — the way of the graph is right; name the difference in the result.

A full page — read the next with `offset`. A refused read is not "no ways": say that the read was refused.

## 3. The choice

By name, take the ways of the class of behaviour the claim is about, and open each with `verstak_look`: the carrier, the command or the scene, what refutes it, what the way does not see. A way of another product that came into the sample — skip it. A released way and one that is past — don't apply.

- **There is a way** — carry it out as written, on the named carrier. It cannot be run here — `blocked`, with the cause in its words, not a replacement by a similar one.
- **The way does not cover the claim whole** — judge the covered part by it, the rest by your own falsifier, by **reality-audit**.
- **No way** — name the carrier and the falsifier yourself, and say in the result: "no way in the graph", with the check worth recording. The holon's steward records it by **rules**, not you.

The limit of the way divides the claim: what the way sees may become `verified`; what lies beyond its limit is at most `provisional`.

## 4. The result

A line per claim: `VERDICT: verified|provisional|contradicted|blocked`, the way's `#N` or "no way in the graph", the command, the exit code, what was observed. A way that no longer fits its carrier — the command is not the one, the artifact is gone — gets a line of its own: it is the steward's debt, and it decides no verdict.
