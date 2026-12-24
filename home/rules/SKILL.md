---
name: rules
description: "Record a rule for agents so that it reaches them at its moment of work: the bridge gives what is marked for agents at the session's start or before the first call of a stage. Triggers: a correction of how agents work, 'here it must be so', 'always do so', 'never do that', 'remember a rule of the project', 'a rule for agents', add a rule for agents; a trap of the repository or a new way of checking is found. Composes writing. Needs the verstak_* tools."
---

# rules — a rule that reaches the agent at its moment

**Use when:** the person corrects how agents work, or says "here it must be so", "always do so", "never do that", "remember a rule of the project", "a rule for agents"; a trap of the repository or a new way of checking is found; a record meant for agents must come at its stage of work. Not a personal fact (**minding**) and not an edit of the project's files. Composes **writing**.

What is recorded with the mark below, the bridge itself puts into the agent's turn: at the session's start, or at the named stage of work, whole. Nobody needs to read rules out of the graph by memory; your work is to record one so that the right rule comes in time and takes nobody else's turn.

## 1. Find what stands first

`verstak_search(realm=<the graph of step 2>, q="", attrs_filter="slice:agents", context_holon=<the holon>, limit=100)` and the semantic search. Found, of the same subject:

- the rule is there and was broken — it came at the wrong stage, or it is said unclearly: mend the stage or the text;
- the correction changes the rule — rewrite the node to what holds now; a second one is not started.

A correction about the course of a one-off job ("no tests this time") does not become a rule: carry it out.

## 2. Whose rule, where it lies

| Source | Where | Who edits |
|---|---|---|
| the person — how agents are to work with them, in any project | the personal graph `mind`, by **minding** | the agent, from their word |
| the person — true on one machine of theirs only | `mind`, that machine's holon (`kind=machine` with `host`), by **minding**; its subject lies in another holon — `host` on the record itself | the agent, from their word |
| this repository | the folder's holon (`holon` of `.verstak.yaml`), or the part of it the rule is about; a folder without our binding has no bridge to give a rule — there `AGENTS.md` | the holon's steward |
| every repository of the working graph | the graph's holon of shared norms: `verstak_search(realm=<graph>, q="", node_type="holon", attrs_filter="kind:standards")`; none → ask the graph's owner where the shared norms live, don't create the holon | its steward |

Not the steward — record a question to them (`posed_to`, **writing**); don't write the rule's node yourself. The scope unclear from the words — ask the person in one line: "only here, or everywhere you work?" A build command, a path, how the code is put together — facts about the code: they live in the repository's files, not here.

## 3. Kind and mark

| What is recorded | Node |
|---|---|
| how it must be | a phenomenon, `given_as="grundsatz"`, `context` to the holon |
| how to do it, step by step | a kriya: "Before … After …", its steps as its `contains` children |
| how to check what was made | a kriya with the stage `verify`: in "After" — the carrier, the command or the scene, what is expected; then what would refute it and what the way does not see; `actor` — the holon's steward |

A kriya lies in the holon through its own phenomena: what it eats (`ahara`) and what it produces (`utpatti`), each with `context` to the holon; the kriya itself has no such arrow. Without them the way is not found in the holon.

On the node itself: `attrs={"slice":"agents"}`, and where one stage is enough — `attrs={"slice":"agents","stage":"<stage>"}`. A third key, `host`, only in `mind`: the record comes only to agents on the machine of that name — all that `hostname` prints, in lower case. The mark goes only on what is recorded for the agent's turn: a product principle, a decision about the system's form, the look of a screen are found from the subject of the edit, without the mark.

**Will.** The person's word "decided", "always so" — `adhimoksha`, who said it in `reasoning`; your own proposal — `chanda`. The rest about modes and arrows — **writing**.

## 4. The stage

Ask: **before which action must the agent know this?**

| Stage | When it comes |
|---|---|
| `start` | the session's start |
| `branch` | creating a branch or a work tree |
| `edit` | editing files; a code invariant too |
| `push` | pushing and opening a PR |
| `merge` | merging and releasing |
| `human` | a question or a message to a human |
| `subagent` | launching a subagent, setting its work |
| `verify` | checking what was made — on a kriya only: the checker reads it (**verifier**), it does not enter the others' turn, and a principle with this stage is read by nobody |
| `finish` | the end of the work |

Records of `edit` come right after the first edit — to check what was made; those of the other stages — before the action itself. The list is closed: the bridge knows no other word. Without a stage a record comes at the start of every session and stays in it to the end — so write only what is needed all through the work. Needed at two stages — more often two rules; truly one — put the earlier.

## 5. The text

The text comes whole and every time, so every phrase in it is paid for with another's attention.

1. **The first phrase — what to do**, in words of action, clear without the node and the talk.
2. When it applies, and by what sign to know the case.
3. Why — one phrase, where without it it would be carried out wrongly.
4. The border: where the rule does not hold.

Histories, dates, names and the case the rule grew out of are not in the text: they are in `reasoning` and the `arose_from` arrow. More than a dozen lines — either several rules sit in one node, or a document is retold: split them into rules of their own, or cut the text down to the one rule.

✓ "Before merging, make sure the checks of the head include the build job and that it passed. `gh pr checks` answers zero also when CI never ran at all."
✗ "Yesterday a PR was merged without CI; the owner asked to be more careful with checks."

## 6. Check and say

Open what you recorded with `verstak_look`: the mark and the stage stand in the attributes, the holon is right, the text reads without context. To the person — one line: what is remembered, where it holds and at which stage it comes.
