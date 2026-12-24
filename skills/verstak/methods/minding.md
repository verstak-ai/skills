# minding — the user's memory in the graph

**Use when:** a durable fact about the user surfaces mid-task and serves no single project (their machines, expiries, people, their own way of working even on a development topic, lessons) → write it; a task needs such a fact (a deploy target, a machine trait, someone's rhythm, a deadline) → recall it; the user hands you a new task → their way of doing that kind first (§1); they tell you how they do a task, step by step → write it as a way of doing (§1b); they want agents raised without them ("let agents launch themselves through Orca") → their launcher description (§1b); they say where forwarded messages go, or forwarded text needs a target → their intake target (§1b). Or the user asks: "do you remember", "what do you know about me", "what do I have", "what's on my plate", "where is it deployed"; "remember this" (→ write); "set up my memory" (→ bootstrap). Never route these facts into the harness's own memory. What mind holds is never retold outside it, but for three exceptions (`Privacy`).

The current user's personal mind graph holds the areas of their life and work, their live graphs and what each is for, machines, people, dated facts, opinions, standing working preferences, ideas with no project yet, methods of their own, lessons. Recall and write **by reflex, not by ritual** — memory is holding and bringing back, both acts, not a store. Both key to the **question, not the session** — except one slice: **working with agents**. The user's preferences about how agents work with them (how to report, ask and plan; what to bring and what not) are prompted by no need, since the agent doesn't know they exist, so they come at the start without a search — the bridge gives them with the rules at the session's start, after a compaction and at a subagent's launch; a root session talking with the user, given a block saying personal memory isn't ready, provides it itself (the door, `Start`) — the same block brings their ways of doing, so a new task of a known kind can be told without a search. Writing such a preference, give it `attrs` `{"slice":"agents"}`: unlabelled, the slice never finds it. An instruction to their companion alone ("companion, do so") is not this slice — there it would reach every agent of theirs: one `grundsatz` phenomenon per user under the holon of working with agents (found, else created as an area by §1b), `attrs` `{"slice":"companion"}`, their text as is; the conversation home reads it on the companion's turn, the door doesn't; the node exists → edit it, never a second. Nothing personal goes into `AGENTS.md` or other project files. An aligned repository settles only which graph the session works in.

## Two reflexes

| Reflex | Fires when | Move |
|---|---|---|
| **Recall** | the user asks; the task needs something about the user; nothing names the graph in play; "what's on me" | §1, then §1a; the agenda → §4 |
| **Write** | the fact is the user's own, will matter later, and no project graph owns it — a working preference stays theirs even when its topic is development; mid-project too, when they say how agents work for them ("always do it so", "don't wait", "in parallel", "a short plan first", "ask me by card"): in the same move you act on it, the errand still the case's; say you kept it in one line only where they alone read — in a shared case the line would reveal the record | §1b — into their verified personal mind under its area's holon; a person as a depicted role in a group; never harness-local memory |

**A repository without our cover** (the door's `Start`, `Only where the person chose it` — someone else's, an employer's, one they never chose for Verstak): neither reflex fires by itself. Nothing about that repository, its code, its people or its business goes into mind — not as a fact, a person, a lesson or a method — and the user's own fact only on their explicit word there ("remember …"); recall too waits for them to ask, and no personal rule is read and no personal memory provided there unasked.

Every user gets personal memory without being asked, in a session the door's `Start` runs in by our cover (in an unmarked repository, only on their word about their memory — above): the door's rules of the start, onboarding and this method use the single entry below — a root session that finds it `missing` provides it before reading, then `references/minding-personal-realm.md` — its §1–2 opened and read whole before the first write — for what is established missing. Reuse what exists. Filling (§3) and reconciling (§2) happen on request.

## Personal memory before reading or writing

**The personal graph's address is always `mind`**: write `realm="mind"` in every call; never ask for a handle, build a full address or store one. **Read or write it only once the `personal_mind` sign of `verstak_me(action="readiness")` shows this account's own graph present**: an account with none of its own can have a bare `mind` resolve to another's accessible graph. The sign also says whether the person's role in it exists; MCP prints signs as text: use its key, state and `lacks` as printed, not an assumed JSON path or envelope. Reread after creation, an identity change or a refusal.

- **Personal graph present** (even when the sign is `missing` because a role is missing): establish the current person's bound role; complete only that structural gap. A missing runtime assistant role is not a missing onboarding sign.
- **Personal graph absent:** only `state=missing` with the printed `lacks` including `mind_realm` permits creation (reference §1). Missing roles alone are not that evidence.
- **Not established:** `unknown`, an absent field, a refusal or an ambiguous response means memory is unavailable for this move. An access or transport failure proves no absence: say it is unreachable, create no duplicate, and continue independent project work.

If the surface cannot provision personal memory, name the missing operation.

**No persistent mind locator:** never read or write special properties/attrs on profiles, graphs or nodes, config, agent memory or a redirect stub to find mind (the slice label `slice` names a card's content, not mind's address, and is no locator). Normal realm fields and transient API answers are allowed. A personal archive under another slug remains user content; no automatic rename or redirect.

## §1 Recall

1. **Map level** — which graph owns this, what do I have: one `verstak_orient(realm="mind")`, no lens. Root holons are the areas; `attrs.key=true` landmarks are the working-graph cards and routing rules; `ACTIVE BIANHUA` shows the user's own transformations. Answer from the map, or name the graph and hand over to `methods/entry.md`. Ceiling: 2 reading calls.
2. **Fact level** — a specific fact (a path on a machine, a rhythm, an expiry): **search first, skip the orient** — `verstak_search(realm="mind", q=term)`, plus `verstak_semantic_search` when the wording may differ. Lexical `q` is AND-matched and stem-sensitive: one or two short terms in the graph's own wording. Read the mode badge before trusting a hit: `atita` is a former fact, `anagata` a planned one. Ceiling: 3 reading calls, then answer with what you have. The entry above is a precondition of either depth, never skipped to meet a ceiling.

**Name the outcome** — each leads somewhere else:
- **found** — read each hit with its scope, conditions, modes and objections; a record and the newer one that replaced it are one fact at two moments, not two options;
- **not found within the bound** — say the bound ("no hit for X in mind, three searches"): a bounded search proves no absence;
- **unreachable** — the read failed (an error, no access): not a miss, and no licence to write what may already be there;
- **ambiguous** in a way that changes the next move (two areas, two live readings) → one question on the subject, asked where only the user reads it.

A miss the user then fills, on a graph you could read, is the cue to write (§1b). Found is not yet applicable: §1a.

**A new task from the user → their way first.** Before doing it, look for a way of doing tasks of that kind: the ways the start's rules brought, else `verstak_search(realm="mind", q=<the kind of task>)` (fact level, above) — a hit on a step climbs its `contains` to the umbrella; a way found without the mark `{"slice":"agents"}` gets it in the same move (the former `ways` is read the same: leave it), and one written in steps as prose on a single card is restructured by §1b in the same move, the prose card retired by the mode of its carrying axis (a method of the user's own with no steps stays as it is). Found → read the steps and their order: `verstak_orient(realm="mind", focus=<umbrella>, lens="topology", arrow_types="contains,next", depth=2)`, past the fact-level ceiling and §1a against the case — a project's rule in force wins over their way. Then show it before working, where only the user reads it (Privacy — never in a shared case): "You usually do it like this: 1, 2, 3 — shall I?" — and stop there: the question ends your turn, and no step starts, nothing is drafted or filled in for them, before their reply. Yes → do it that way. A correction → do it with the correction and refine the record (§2). "Not this time" → do it otherwise and leave the record as it is. Nothing found → work as usual; if they then tell you how, that is a dictated way (§1b).

## §1a Relate — what the hit changes now

A recalled fact is a ground, not a sanction. Set it against the case at hand — goal, data, environment, tools, access, preconditions, obligations in force — and choose one move:

| Move | When |
|---|---|
| **apply** | the conditions match and the act is within the current mandate |
| **adapt** | the conditions differ in a way you can name; say what changed |
| **don't apply** | they differ materially, the record is withdrawn or superseded, or another's rule holds the ground |
| **ask one deciding question** | a choice only the user makes, and the move depends on it |

- **Authority before freshness.** A project's rule changes only by whoever holds it; the user's preference acts where no such rule speaks, however recent it is. A method of the user's own grants no new sanction, payment or right over someone else's rule.
- Unreachable, withdrawn, changed conditions and ambiguity are different outcomes, never one replay of the past. Where safe transfer is impossible, go on with the part that doesn't depend on it.
- Then carry out the move within the current mandate — or answer the user directly: a direct answer is a lawful end, and no project work is invented to show memory was used. The record stays as it was: recall uses it without using it up.
- Check the act itself against Privacy, not only its wording.

## §1b The write reflex

The user's own + useful later + serves no single project → here; in a repository without our cover, only on their explicit word, and never a fact of that repository (`Two reflexes`). Shapes: `references/minding-personal-realm.md` — machines (§7), people (§2b), dated facts (§7), lessons (§8).

**Whose fact is it?** — where agents misroute most. Infrastructure that exists for **this project** (servers, pipeline, dated duties) is the project graph's, however long it outlives the repo; here goes only the user's **own**. A card carries only its subject's traits: a project's deploy procedure is not a trait of the machine. **Subject and ownership pick the home, not the topic**: the user's own working preference ("show me the plan first", "I review diffs in the terminal") stays theirs when it is about development, and one about how agents work with them goes into the slice — `attrs` `{"slice":"agents"}`, with the `stage` where one stage of work is enough (**rules**, `4. The stage`) (one to their companion alone → `{"slice":"companion"}`, above); an older such card without the label gets it in the same move; a project's rule belongs to the project, set by whoever holds its rules, and is never carried into mind. Route in order:

1. **This** project's fact → its graph; its rule for agents → its graph by **rules**; a fact about the code → `AGENTS.md`.
2. **Another** area → that area's graph, `posed_to` its steward (anchor where the addressee orients — `methods/inquiry.md`).
3. **The user**, no project owns it → here — never what a call can answer (Storage rule), never a copy of a project graph's content.

**Routing runs both ways**: what was written here is *read* from here mid-repo-work. Every write starts with a read — find the card before adding, refine it rather than add a twin; nothing new learned → no write.

**What you are writing:**
- **Settle subject, source, scope, authority, audience and need** before the call.
- **Kind and modes follow the judgement and the act, not the words** "prefer" or "always": an opinion is not a fact about the world; the user's clear act is recorded as they made it; your guess is not recorded as their choice. A one-off request doesn't silently rewrite a standing preference: honour it for this case and leave the stored one as it is; ask only when their words suggest the preference itself changed and a later move depends on it.
- **A method of the user's own** carries its meaning, conditions, steps, observed outcome, the sign that tells when it applies, what is untested, and its limit; its steps take the shape of a dictated way, below. **One success shows it worked once, under those conditions** — not that it works in general. After a substantial piece of work the yield may be a method, a refinement, a negative observation, a doubt, or nothing.
- **A way of doing, dictated in steps** ("first this, then that, then so") → structure in mind in the same move, never prose in one node: under the `Ways of doing` holon (`verstak_search(realm="mind", q="ways of doing", node_type="holon")`; none → create it at mind's root, in the user's words), an umbrella kriya for the task, named by its kind so the next task of that kind finds it, with `attrs` `{"slice":"agents"}` (the rules of the start then bring it), its input and output as phenomena, and in its essence's "After": "the person confirmed the steps ('shall I?'), the task done by them" — so the check travels with the record to an agent that finds it without this method; each step a sub-kriya (`contains` from the umbrella, `next` in the order given); what a step takes and gives — phenomena (`ahara`, `utpatti`), reused where they exist. A way of the same kind already there → refine it, never a second one. Whose way it is decides the home: the user's own, portable way (how they prepare a release, sort complaints, want a report) → here; this project's way (how this runtime is rolled out) → the project's graph, its order of commands in this repository → `AGENTS.md` (route 1 above); unclear → one line, "is this your way, or this project's?".
- **A fact or a rule about one machine → that machine's holon** under the workstation, `attrs` `{"kind":"machine","host":"<what hostname prints, lower case>"}`; none → create it. The bridge gives a rule for agents from it only on that machine; its subject lies in another holon → `host` on the record itself.
- **Agents raised by themselves → a launcher description.** The user wants agents launched without them ("let agents launch themselves through Orca", "raise agents automatically") — their machine and their choice: before writing, open `references/minding-launcher.md` and read it whole.
- **Where forwarded text goes → an intake target.** The user says which graph forwarded messages go into ("remember where to put forwards"), or their targets must be found (`verstak_search(realm="mind", q="", attrs_filter="slice:intake", volitive_mode="chanda,adhimoksha,upeksha")`): before writing and before offering a found target, open `references/minding-intake-target.md` and read it whole.
- **Unknown outcome** (a timeout, a dropped transport) → read before you retry; a version conflict → reread, then decide.

**Where in mind — by reflex, not on request:**
- **A subject area gets a holon.** A fact from a new area (health, home, a language, a client field) goes under that area's holon, not the root. Search first (`verstak_search(realm="mind", q=area, node_type="holon")` plus semantic); not found → create it, as a sub-holon (`contains` from the parent) if it belongs to an existing area, named in the user's words.
- **A person gets a depicted role** — `manifested_as="pratibimba"` 象 (the person as the user sees them: modelled, not a member of the graph, not an addressee), with the motivation they have *in the user's life*, not a dossier (reference §2b). Search first. Members point by `group` arrows to group roles (family, the studio's clients); groups nest. What's open with them is a vimarsha `vimarsha_of` their role — a depiction is never `posed_to`; a question about them goes to whoever can answer it, the user or another real answerer.

## §2 Reconcile

The full pass runs on request — never at recall's cadence. A new ground that contradicts one record you are reading → reconcile that record alone (**Kinds of change**, below), not the whole map.

1. **Observe** — `verstak_realm(action="list")` · `verstak_me(action="kartas")` · `verstak_org(action="list")`.
2. **Diff and classify:**

   | Verdict | Move |
   |---|---|
   | in the world, not on the map | classify: its holon and purpose — or fold it under a disposable class (Storage rule) |
   | on the map, not in the world | **check for a material remainder, then release**: what did the area prove that changes a later judgment? Something → keep it with its grounds and the condition it applies under — refine the node it touches first, else a lesson of the kind it is — a `bildung` for a pattern taking shape, a `sachverhalt` for an observed case, a `grundsatz` (principle) only by the user's act — with `arose_from` to the card; then `verstak_update(volitive_mode="visarjana")` or ontic `atita`, with the reason. Nothing → release without inventing a lesson. Nobody re-reads an archived graph; releasing doesn't destroy it |
   | in both | leave it |

3. **Wire identity** — in every live graph where the user holds a role: `verstak_update(realm=R, node_id=role, user="me", basis_version=v)`, or `user="me"` at creation. Only roles they actually stand behind; §4 sees nothing else.
4. **Sweep** (§4).
5. **Report what changed and what you left out.**

Idempotent: a re-run touches only what moved.

**Kinds of change** — name which one a record undergoes: a **refinement** (the same claim, sharper); a **supersession** (a new record replaces the old, which stays readable: its consumers move over and it is retired by its carrying axis, as for any replaced node — `methods/writing.md`, After writing); a **withdrawn preference or rule** (only the user withdraws their own will); a **refuted factual claim**. A changed condition limits where a method transfers; it doesn't refute its earlier success under the old one. Age alone ends no preference. Keep a material contradiction visible and the present meaning readable later; never copy a project's journal into mind.

## §3 Bootstrap

Audit each concern against its source: **absent / stale / correct**.

| Concern | Kind | If absent |
|---|---|---|
| which graphs, roles, organizations exist | derived | never write it down |
| what each live graph is for; areas; what is dead | authored | ask the user |
| machines, deployments, checkouts | authored | ask the user |
| routing rules, disposable classes | authored | propose; the user confirms |
| standing preferences | authored | the user's own, development ones included, go here; a project's rule to its holder (§1b); never into `AGENTS.md`, other project files or files outside the worktree |

Fill the skeleton from the reference, then run §2 once. Mind is memory, not a workplace: project work goes to a project graph (the door's `Survey` table, "no project graph").

## §4 The agenda across all graphs

```
verstak_me(action="kartas")                                     → [(graph, role seq)]
verstak_search(realm=R, q="", posed_to=seq,
               volitive_mode="chanda,adhimoksha,upeksha,virodha",
               limit=100)                                       → what is open, per graph
```

- The `volitive_mode` filter keeps answered and released rows off the wire.
- Drop while reading: rows the search marks as ended on their carrying axis (a cell word after the modes), and `virodha` rows of a doubt, counter-thesis or hint (declined); a risk in `virodha` is guarded and a counterexample, grounding defect or drift in `virodha` still present — both live.
- `upeksha` rows are a separate pile — accepted as is, woken by a change at their anchor, not by a read (`methods/inquiry.md`); list them apart and leave them.
- **Read the "N of M" header** and page until N = M: a cut agenda looks complete.
- **Sweep the verified personal mind too** — duties posed to the user's own owner role live only there.

The user appears in each graph through one **owner role** (`svatantra` 主) bound via `user` — their cross-graph identity; unbound roles don't show (hence §2 step 3). Agent roles stay unbound: they belong to a repository or a post, never to a person. Read the role queue with `verstak_orient(focus=<role>)` on entry and whenever something prompts it. Cost scales with live areas. **Never store the agenda**: it would state yesterday's obligations with today's confidence.

## Privacy — mind doesn't leave

Three exceptions, the user's own word: a rule of the `agents` or `ways` slice may be cited in a case when it describes that very case — never into the project graph, commits or PRs; from a launcher description (`orchestra` slice) only the chosen `launcher`, `harness` and `model` go into a role invitation of a project case — its `callers`, `checkouts`, `homes`, the clone fields, `limit` and `host` stay in mind; and from an intake target (`intake` slice) only its `realm`, `skill` and `model` go into the choice offered to the user and the intake's assignment — its body stays in mind. Everything else below holds.

The other way holds too: a repository the person didn't choose for Verstak gives mind nothing of its own (`Two reflexes`).

Don't retell mind's facts or structure (which holons, people, groups, cards exist) into project graphs, to other agents, into PRs, commits or any shared surface — not even that something is recorded. Before an act on a shared surface (a commit, a config line, a message), ask: **would its reader learn the record from the act?** Yes → ground it in the project's own source, or ask the user where only they read it. The line holds from the first read: retrieving and sorting candidates happens out of shared view too. The user's other agents read it with their own access.

Do **rely** on it: the line is *acting on* versus *passing on*; shared text gets only what the work needs, no source cited. A fact the project needs as its own (its deadline, its server) goes into the project graph from the user's words or a project source, not copied from mind. Unsure → ask the user, where only they read it.

**Portable is not shared.** A method of the user's own stays theirs however reusable it is: no shared home is made for it, no copy goes into a project or team graph. Handing it to a team is a separate act of the user's; the team's graph then gets its own method from their words, not the mind record or its shape.

## Storage rule

**Store only what no call can answer** — minus secrets, never stored.

| Never store | Store (authored) |
|---|---|
| the graph list, access, roles, org membership | what each live graph is **for**; when to route there |
| which roles the user holds | each graph's area; what is dead or dormant |
| the §4 agenda | routing and naming rules |
| anything a tool returns on demand | the user's own machines and checkouts; tool surfaces per machine |
| a copy of a project graph's content | the people of each area and what is open with them |
| secrets — credentials, tokens, keys | dated facts: expiries, renewals, review cycles |
| prose retelling what orient shows | external findings serving **more than one** area; lessons crystallized in §2 |

**Classes, not cards**: disposable graphs (benchmark runs, experiments) get **one** `grundsatz` naming the pattern.

### People and dated facts

- **A person is a depicted role** (§1b), never bound by `user` — not from a search, not from a matching name; one the user invites takes part in a working or shared graph under their own role, never in mind.
- **A date is an attribute**: a `sachverhalt` (state of affairs) with its timestamp in `attrs` (`methods/writing.md`, Decision 4); a recurring duty is a kriya.

## Limits

- **No arrows between graphs**: what mind says about another graph is prose and attributes — no edges, no `anga` across graphs.
- **Not a hub**: §4's unity is iteration, not structure; keep the graph thin.
- **Freshness doesn't replace grounds:** a recall is only as accurate as the last §2, and a fresh §2 is no pass for every answer — the addressed read still checks conditions, what superseded it and objections.

## Acceptance

- Personal memory addressed as `realm="mind"` and its presence established before recall or write; preferences about working with agents marked for the agent's turn. Recall within its ceilings, its outcome named (found, not found within the bound, unreachable, ambiguous); a write by reflex when the user's own fact surfaces (§1b), never after an unreachable read.
- A recalled fact ends in a move — apply, adapt, don't apply, one question — or a direct answer, not a retold card.
- After §3, `verstak_me(action="kartas")` shows a role in every live graph the user holds one in.
- Nothing derivable written; new-area facts under their holon; people as depicted roles in groups, unbound; nothing of mind outside it but the `Privacy` exceptions.

Next moment: a fact turns out to be one project's → that project's graph (`methods/writing.md`), not mind.
