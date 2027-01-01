---
name: integrity
description: "Trace affected neighbours in both directions before changing a contract. Triggers: 'integrate X with Y', 'integration scope', 'cold review', 'who is affected', 'what breaks', 'is this backed by the graph', 'claim audit'."
---

# integrity — tracing the reach of a change

Work through **oracle** and **collab**.
If a mediator is missing or fails, read `direct`.

## Before an edit and in cold review

Give the oracle the boundary of the work, who answers for it and the promises that change. Before code, start from the brief and current design. In review, read the full diff from the named accepted base to the named head and the grounds for each affected part. For a release, compare the previous accepted release with the frozen candidate. Ask for missing references before reviewing. The author's retelling of what changed is not a ground. Ask for reads only while establishing scope.

Ask, "What must arrive here, from where and with what guarantees? Who relies on the result, the order of steps or a shared rule?" Follow each changed handoff across team boundaries until the requirements and consequences stop changing. Check failures, retries and indirect users too. When the other end lies elsewhere, name both ends. If no recipient turns up, distinguish a missing connection in the account from a result nobody takes.

A **seam pair** is one handoff or shared rule between the part you change and one neighbour: what passes, who gives it, who takes it and who answers for the other side. The same result taken by two neighbours makes two pairs. Its failures and retries stay in the pair.

Give each pair one outcome, with grounds and a next move.

- `ready` — you've followed the path, settled the required questions and can reach the evidence. Check behaviour by **reality-audit**.
- `question` — a decision remains. Use **inquiry**.
- `wake` — a neighbour must act. Reach them through the secretary in the integration case.
- `graph-gap` — part of the account is missing. Restore it by **design** or **weaving**. A handoff found in the code is restored by a connection: the neighbour's action that takes it, with its actor. Naming the recipient in a description doesn't close the gap.
- `unknown` — evidence falls short. Say what you still need to see. Never raise it to `ready` by inference from the source code.

The author writes the pairs with their outcomes as lines in the change's case before the first edit. They are conclusions, so they stay out of the review brief. The reviewer reads them in the case only after its own walk and compares: a pair the author lacks, an outcome it disagrees with, or no pairs at all is a finding.

A change isn't finished while a question about what it touches stays unanswered: each touched part is shown unaffected or given its question. An independent reviewer returns findings without edits and names a `graph-gap` first, in its case line and its final message, not only in the report file. Without enough grounds, or where the account breaks, it returns that context is missing (`NEEDS_CONTEXT`), never an approval. The implementer returns observed discrepancies to the oracle, repairs gaps and repeats the walk. A `graph-gap` the reviewer named is closed by a connection before the work is called ready, or the implementer says what stays open and why.

## Integration

Through the secretary find or open a shared case on the result that changes hands. Before implementation agree on one sample, the expected outcome, a failure and how each side will check. Compare actual results from both sides on that sample and get the receiving side's decision. Give the oracle the confirmed contract and what remains open. Have the secretary record what was promised, what was delivered and where the two differed. The shared case closes only when each side has its own line with the outcome it observed.

## A large change

Ask the oracle to set aside consequences already considered. Group the rest by the decision they share. Show the owner what you propose to include and exclude, with reasons. Within the accepted scope, save one testable question per group with its addressee. On a later pass update the existing questions. This pass never creates a new shared aim: something that looks like another one goes to the person as an observation for **assembly**.

## Auditing a report

Separate claims of ownership, dependency, handoff and risk coverage. Ask the oracle for the grounds of each. Return each claim paired with evidence or a gap. Propose restoring supported omissions and correcting overstatements in the text. The owner chooses each claim's fate. Never add connections only to make the prose true. Leave records unchanged during the audit.
