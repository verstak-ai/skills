---
name: door-phrasebook
description: "Reference for the verstak skill: what users call the thing they need — the marker phrases that tell neighbouring methods apart when a request falls between routes or into none. Load when the door points here; not a task of its own."
---

# Phrasebook: what users call the thing they need

Open this when `verstak`'s routes didn't resolve a request: the phrase fell between two routes, or into none. The phrases are not templates — they show register and concern; recognise the kind of request by them, not by the letter. **Gets** is what the user ends up holding.

## Contested pairs — read first

Dividing signs: `verstak`, Step 3 (the two channel pairs carry theirs below). Here, the words that give each pair away.

| Pair | Marker words |
|---|---|
| **reconcile** ↔ **weaving** | reconcile: "in the code", "after the merge", "we renamed it". weaving: "there's no link", "where does this come from", "who does this" |
| **integrity** ↔ **reality-audit** | reality-audit: any verb about working — "works", "fixed", "shipped", "installs". integrity: "who's affected", "is it backed by anything" |
| **rules** ↔ **writing** / **minding** | rules: a correction of how agents work — "here it must be so", "always do so", "never do that", a trap of this repository, "how do we check this here". writing: a decision, a risk, a fact of the work. minding: how this user wants to be worked with, in any project |
| **verifier** ↔ **reality-audit** | verifier: "check what was made", "by the project's ways", "what verifies this", "run the check" — the way comes from the graph. reality-audit: "does it really work", "I don't take your word for it" — the falsifier is built where no way holds |
| **inquiry** ↔ **assembly** | inquiry: singular — "this question", "close it", "put it aside". assembly: "all of this", "the picture", "directions" |
| **writing** ↔ **design** | writing: a fact being stated. design: "what's best", "which one", "think it through" |
| **writing** ↔ **minding** | minding: "I", "me", "my" about machines, deadlines, people, habits — not about one project |
| **writing** ↔ **intake** | intake: "it says here", "they sent", "in this article", a link in the request |
| **entry** ↔ **integrity** | entry reads what's recorded about a place; integrity walks what a change touches: "what breaks", "who should I warn" |
| **design** ↔ **code-work** | "just do it, we've decided" → code-work |
| hearing ↔ addressing (**collaborate**) | hearing — arrived, silence, no author: "you can't hear me", "writes have no author". addressing — to whom, what (`Exchange`): "ask the other one", "who owns this" |
| **foreman** ↔ **architect** | "plan the waves", "who takes each part?" → Chief of Staff. "Can these parts share a contract?" → system architect. |
| **lead** ↔ **architect** | lead: "this case", "close it", "hand over the lead". architect: "the system", "across holons", "the contract" |
| **autonomous** ↔ **foreman** | foreman: "spread this across the agents", "who's stuck". autonomous: "work on your own", "take it to merge" |
| **establish-mcp** ↔ **collaborate** | establish-mcp, connecting and maintaining the bridge: "I don't see the tools", "oauth", "update the bridge". collaborate, the seat and the channel's hearing: "you can't hear me", "the frame didn't arrive". "Writes have no author" — collaborate first; still authorless after standing again → establish-mcp |
| **feedback** ↔ a complaint about the work | feedback: "the skill is wrong", "the description says one thing, it does another" |

**A standing preference — one sign, whom it binds:** "always show the plan" said as this repo's rule by whoever holds its rules, binding anyone who works on this repo → the project's graph by **rules** (in a folder without our binding, `AGENTS.md`); how this user wants to be worked with, wherever they are → minding. Neither sign → keep it personal and ask; never write it to the repo on a guess — a personal preference in `AGENTS.md` binds others on a shared surface, while a project rule kept in mind is only missed by other agents. Files outside the worktree configure nothing.

Still unresolved → ask the user in one line, naming both readings and what you'd do for each.

## entry — "what's actually recorded here"

**Gets:** an answer standing on their records. "what's going on with the project?" · "find what we decided" · "why did we do it this way?" · "catch me up"
**Elsewhere:** "what breaks if I change it" → integrity · "the picture" → assembly · "does it work" → reality-audit · "the graph won't connect" → establish-mcp · "write down what we decided" → writing.

## writing — "so it doesn't get lost"

**Gets:** a record anyone can find later. "write this down" · "record that we decided against the queue" · "note there's a risk" · "put this on Sam, he should answer"
**Elsewhere:** "remember I'm on an old MacBook" → minding · "always do so here", a correction of how agents work → rules · "think through how to build it" → design · "the connection is missing" → weaving · "close this question" → inquiry · "open a direction" → assembly · "record what this issue says" → intake.

## design — "how should this be built"

**Gets:** a path from the goal back to what exists, with order and risks. "let's think through refunds" · "what can go wrong?"
**Elsewhere:** "just do it" → code-work · "we decided X, record it" → writing · "what does it affect" → integrity · "turn their draft spec into something" → intake, then here. No goal named → ask; design doesn't invent it.

## weaving — "the links aren't drawn"

**Gets:** a graph that holds: each output consumed, each link with a sense, each action one actor. "tie the ends together" · "who actually does this?" · "something creates this, nothing cleans it up"
**Elsewhere:** "how to build it" → design · "answer the open questions" → inquiry or assembly · "what else does it affect" → integrity · "create a node" → writing. Needs an existing graph.

## code-work — "just build it"

**Gets:** the change merged: the graph read first, the graph caught up after. "fix this bug" · "we've decided, build it" · "open the PR"
**Elsewhere:** an open structural choice → design · "does it work" → reality-audit · "tidy after the merge" → reconcile.

## reconcile — "the graph lies about the code"

**Gets:** code and record back in line, plus a report of debts. "check the graph against the code" · "we merged — clean up after us" · "nothing left about what we ripped out?"
**Elsewhere:** "a link is missing" → weaving · "does it work" → reality-audit · "is the report even true?" → integrity · "fix the neighbours' area" → a question to their steward (collaborate), never silently.

## inquiry — "what's open"

**Gets:** each question with one outcome, the understanding recorded. "what's hanging?" · "close this, we've answered it" · "put this aside" · "retire it properly"
**Elsewhere:** "write a question down" → writing · "group into directions" → assembly · "close them all so the list is clean" → the user's decision · "done, it works" → reality-audit first · "my question hangs in the void" → no addressee: inquiry; addressee named but their seat empty: collaborate, `Exchange`.

## assembly — "I'm drowning"

**Gets:** directions with goals and order, questions folded under them, an agenda of what only they decide. "pull it all together" · "what do I have to decide myself?"
**Elsewhere:** "plan from the goal" → design · "fix the links" → weaving · "close this one question" → inquiry. A new direction: create it as your proposal (`chanda`) and offer its name and goal; it is held only once the owner accepts.

## integrity — "who does this affect"

**Gets:** what's affected, with owners and status — or "claimed × backed by". "hook our service up to theirs" · "we're changing the format — who reads it?" · "is this report backed by anything?"
**Elsewhere:** "check it really works" → reality-audit · "how to adapt it" → design · "finish the link" → weaving · "wake the neighbour" → collaborate.

## reality-audit — "I don't take your word for it"

**Gets:** "claim × verdict" with a named carrier and exit code. "show me" · "tests pass but it doesn't work for me" · "accept the work"
**Elsewhere:** "what does this touch" → integrity · "code against the graph" → reconcile · "check it by the project's ways" → verifier · "the skill let me down" → feedback · "what counts as done" → design, never mid-work · "review my diff" → a cold review. Needs no graph.

## verifier — "check what was made"

**Gets:** one verdict per claim, by the ways of checking the graph holds — found in the folder's holon and the holons above, run on their carriers as written. "check what was made" · "accept the work by the project's ways" · "what verifies this" · "run the check"
**Elsewhere:** "does it really work" → reality-audit (how to judge; where no way holds) · "review the diff" → a cold review · a fix → the author. Not a review and not a repair.

## rules — "a rule for agents"

**Gets:** a record marked for agents, with its stage of work, that the bridge gives at the session's start or before the first call of the stage. "here it must be so" · "always do so" · "never do that" · "remember a rule of the project" · "a trap of this repo" · "a new way of checking"
**Elsewhere:** a decision or a risk → writing · how this user wants to be worked with, anywhere → minding · a build command, a config, a path → `AGENTS.md` · a correction for this one job ("no tests this time") → carried out, not recorded.

## intake — "here's someone else's text"

**Gets:** nodes linked to their source, no duplicates, honest trust. "pull in our GitHub issues" · "here's the README, record it"
**Elsewhere:** "record what we decided" → writing · "a roadmap from the issues" → product-roadmap (it composes intake). The slice is declared, never "the whole tracker".

## autonomous — "work on your own"

**Gets:** an agent that wakes on a signal (the user's word, a case message, an event), carries work to merged and leaves a readable trail. "go on watch" · "take it to merge, not to 'I pushed'" · "hand over the post"
**Elsewhere:** "spread across the agents" → foreman · "you can't hear me", "ask the other one" → collaborate · "assemble the graph" → assembly. No agent role in the binding (`.verstak.yaml`) → say the folder isn't attached; offer onboarding.

## collaborate — "you can't hear me"

**Gets:** a live channel — reachable, visibly listening, writes signed. "are you there?" · "messages stuck undelivered" · "your writes have no author" · "drop the seat" (a bare release; handing over the watch is autonomous)
**Elsewhere:** "task the agents" → foreman · "the tools won't connect" → establish-mcp · "how is their work going" → not on the board.

### collaborate, `Writing to the person` — "write to me", "send it to my Telegram"

**Gets:** the word carried where they read — Telegram and the window; whether it shows is their settings' — with no blocked console and no needless invitation into a case, by kind: a choice as an `ask` card in the subject's case, a notice they asked for as a channel word to their `receiver` (`@handle`), a question of substance as a vimarsha. "ping me in Telegram when it's merged" · "send me the link" · "ask me if it forks" · "tell me whether to ship" · "report back when you're done"
**Elsewhere:** "ask the other agent" → `Exchange` · "you can't hear me" → collaborate's repair tree · "what's on my plate" → assistant.

### collaborate, `Exchange` — "ask the other one"

**Gets:** the question at the right addressee — a case message, or a vimarsha if substantive — the addressee woken, the answer recorded. "ask the other agent" · "pass it to whoever handles it" · "tell the other one not to build the same thing" · "escalate to me" · "who owns this?"
**Elsewhere:** "split the work" → foreman · "write down what we agreed" → by substance, not a "we talked" record. Needs a named seat, not hearing: a seat you hold is enough to speak (`door-start`, `A seat for a watch or a write`).

## architect — "architect", "hold integrity"

**Gets:** a system architect — one agent holding the system's form across holons: contracts, schemes, lifecycles in the graph, reuse of what exists, integrity between holons; decisions prepared with options and cost, disputed questions of structure settled, no drift into code. "hold the architecture" · "design it across holons, not per holon" · "prep a decision, I'll choose" · "check what we built against what we designed" · "who owns this, where's the boundary" · "we need an architectural review"
**Elsewhere:** a feature inside one holon → design · "check it works" with no tasking → reality-audit · "spread across the agents", "task the agents", "accept the work" → foreman · "lead / close this case", "hand over the lead" → lead: the case's opener leads it while a participant · "do it yourself" → code-work.

## lead — "you lead this case"

**Gets:** the case moved to its outcome: work set by references with a check, accepted by running it, the lead handed over by agreement, the case closed with evidence. "lead the case" · "close the case" · "hand over the lead"
**Elsewhere:** the system's form, a contract across holons → architect · many agents, waves → foreman · "what's in my cases" → assistant.

## foreman — "chief of staff", "spread this across the agents"

**Gets:** the Chief of Staff ("foreman", "commander", "team lead"), who hands out work, notices who's stuck, and brings up only what needs the user's word. "assign this area to a deputy chief of staff" → **foreman**, `Deputies`. "take the post" · "who's stuck?" · "task the agents by the graph, not by text" · "accept the work" · "plan the transformation in waves"
**Elsewhere:** one assignment on the user's word → assistant; a handoff between agents → collaborate · "just do this small thing" → code-work · "an agenda" → assembly. Launched without the user's word → ask whether you coordinate.

## assistant — "how are things"

**Gets:** one summary across their cases and one point through which their words reach the right case. "what's on my plate?" · "any questions?" · "what's happening with case #12?"
**Elsewhere:** "who should I raise" → foreman · "lead / close this case" → lead · "what's recorded about X" → entry.

## feedback — "the tool let me down"

**Gets:** a concrete instance, recorded where whoever fixes it acts. "this skill is broken, log it" · "I lost an hour because this isn't written anywhere"
**Elsewhere:** the person says the product is broken → help · a defect in code you work on → code-work · an opinion with no instance → doesn't start · "my skill is old" → establish-mcp, `Updating`.

## establish-mcp — "connect the graph"

**Gets:** connecting — tools that answer, ending where entry begins; maintenance — a checked version, a server switch, or an update with a restart. "bring up the bridge" · "I don't see the Verstak tools" · "oauth won't go through" · "update the bridge" · "which bridge version"
**Elsewhere:** "writes have no author" → collaborate · "upstream unreachable" → the server or network · "tools answer, but not as promised" → surface drift.

## minding — "remember this about me"

**Gets:** a personal graph, and answers about themselves from it. "remember I'm on an M1 with 16 gigs" · "what do you know about me?"
**Elsewhere:** "prod runs on that machine" → a project fact · "every change in this repo gets a plan", from whoever holds its rules → the project's graph by **rules** ("always show me a plan first" and "keep replies short" stay here) · tokens and secrets → never.

## An `AGENTS.md`, on request — "set up AGENTS.md" (`door-repo-setup`)

**Gets:** a compact `AGENTS.md` from the repository's checked facts and the project owner's choices, no one else's style norms. "add an AGENTS.md" · "we're starting an empty repo, set up the gate"
**Elsewhere:** a folder not yet attached → onboarding first · "set up the subagents", "clean up the old hooks" → establish-mcp (`prepare --roles`, `prepare`) · "add a line to the config" → a file edit · "fix CI" → code-work. Never offered unprompted.

## product-roadmap — "drowning in tickets"

**Gets:** a roadmap on disk: what the product is, the next three moves, directions in dependency order. "what should I do next here?" · "three repos, one product"
**Elsewhere:** "what's in progress" → assistant (widgets in the Verstak window) · "plan this feature" → design · "estimate the timeline" → not here; directions stay hypotheses. An empty backlog is no stop: the present and merged changes drive it.
