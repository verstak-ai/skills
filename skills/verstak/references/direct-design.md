# design — designing a system as a graph

**Use when:** a structural choice opens — competing paths, ownership, a boundary, a dependency direction; a decision is made ("we decided", "persist this design"); a brainstorm ends. Phrases: "design this", "let's think it through", "architecture", "plan the system". Out of failure 5 (the door, `The method fails in five ways`): design with the graph, not around it.

The graph is a stable projection of the spec: a decision or risk outside it won't survive the session; behaviour that lives only in it is unverified — external sources, public boundaries and runtime evidence are what it's checked against.

**A subject spanning several holons, or a transformation as a whole, goes to the architect first** — told by the graph, not by the phrase: you hold the post → `methods/architect.md`, and this method designs each holon's part it hands down; else bring the subject in a case to the seat holding the post; none on the board → design your own holon's part here, the rest named to the user, who raises the post (`methods/architect.md`, `A sibling missing`). **The telos is the owner's; the design is yours to write now.** On "think it through" or "we want X", the design goes into the graph in the same turn — in prose only, it is failure 5. Search, then weave the new flow into the phenomena already there; all you design is `anagata`+`chanda` (`vartamana` only for what already runs); risks; a vimarsha `posed_to` whoever must answer. Every arrow carries `sense`. A *new* transformation you may create too, but as your assumption, never as accepted (below).

## Routing boundary

Design starts where a structural choice is open (a lifecycle among them) or a decision must outlive the session. An accepted concrete request is implemented through the repository's normal flow; `methods/writing.md` only for a lasting correction, dependency, boundary or question it uncovered.

## Interop: elicitation kits (e.g. superpowers brainstorming)

If a brainstorming skill is installed, use it for elicitation; its spec file is a draft — pass it through `methods/intake.md` and stitch it in here.

## Principles

| # | Principle | For you |
|---|---|---|
| P1 | Every thing is born and dies | Each `ding` or `sachverhalt` phenomenon needs `utpatti` (an action producing it) and `ahara` (one consuming it). `leaked` = the end isn't modelled — model the end true of the subject, which may be a hand-off or the end of custody (`methods/weaving.md`, Op 5). |
| P2 | A complex system can only grow | A planned end in `anagata` with its actual will, and open vimarshas, hold what's deferred (`methods/weaving.md`, Op 5). Depth on the first pass yields a shallow graph (all named, nothing stitched) or a fat node. |
| P3 | The graph is a tension with reality | Intake lowers it; design raises it — the graph describes what doesn't exist yet. Each vimarsha marks a tension to work. |
| P4 | Tensions tell the truth | Close the structure, never suppress (no `attrs` to mute). A tension that looks wrong is a detector bug. |

## Starting modes

A designed node is born **planned, not done** — the design triad, and the "done" stamp it must never carry: `methods/writing.md`, Decision 3. **Moving to `vartamana` is a separate, witnessed event**: the practice actually started, confirmed on its canonical carrier (`methods/reality-audit.md`), not by intent. Will matures `chanda → adhimoksha`; urgency and priority never go in `attrs`.

**A design doesn't erase live practice.** The practice that runs today is recorded before the design: `pratyakshita` only for what was seen running, `anumita` for what is known from records alone. Leave alone the arrows and the body of a practised kriya whose transition touches a neighbouring holon until its steward answers: the planned kriya stands beside it, and the question to the neighbour names what it will replace.

## A kriya born of will belongs to a transformation

A kriya recorded because the user wants it to exist (or stop), not from testimony ("it works this way"), is part of a **bianhua** — a qualitative transformation whose `telos` names what the system becomes. Attach its driving vimarshas (the *path*) and the kriya itself (the *arrival*) by `anga` (grammar: `methods/writing.md`, Decision 5). Search the forest first (`lens="bianhua"`): an existing one that fits takes the design's kriyas as `anga` now. None fits → create one as your assumption, not the owner's will (its modes and the owner's acceptance: `methods/writing.md`, Decision 1, the bianhua paragraph). Propose its name and telos to the user as `methods/assembly.md`, step 5, asks it (the question's path and form: `methods/collaborate.md`, `Asking the user`) — accepting a telos is a person's act, and the escalation role carries the question, not the right (`references/door-start.md`, `Addresses and rules`). Until accepted its kriyas hang on it by `anga` as usual (`methods/assembly.md`, step 5).

## Four phases

Enter where the graph's maturity calls; any phase can send you back.

### Phase 1: backward chaining (right to left)

Goal → path → risks → thesis; given_as flows `sachverhalt` → `bildung` → `grundsatz`/`vollzug`.

```
TRIGGER: a goal exists, a path does not
DO:
  1. Name the goal as the phenomenon it is — a state of affairs, a thing, or
     both (anagata+chanda); the goal is the owner's — name it in dialogue, the
     user accepts it
  2. verstak_search + verstak_semantic_search: already in the graph? Like problems
     solved, like components, contracts that recombined and minimally finished
     make this one? Integration over a new build
  3. Who takes the goal? A hand-off kriya — ahara on the goal, no utpatti, actor an
     owner (svatantra) or guest (agantuka). The right edge stands before you recurse
  4. From the goal: "what produces this?" → a kriya + its ahara phenomenon
  5. Recurse until something is given from outside → an observation kriya
     (utpatti without ahara, actor whoever saw it)
  6. List every outcome, refusal and missing input included: each reaches the
     goal's sign of success and someone who takes it, or it isn't designed yet
OUT: a path of kriyas from entry to goal → Phase 2
```

### Phase 2: forward weaving (left to right)

```
TRIGGER: a path exists, not every phenomenon is served
DO:
  1. Walk the path. Per phenomenon: no utpatti → relay-gap → add a producer;
     no ahara → leaked → add end-of-life at the same abstraction level;
     context → holon set?
     (without a home holon it's invisible to holon-scoped orienting)
  2. Per kriya: exactly one actor (two → split; unknown → a vimarsha posed_to
     the holon's steward "who does X?", no actor until answered); sense on every arrow;
     ahara/utpatti on the right phenomena (after a distinction: reconnect);
     like another agent's kriya? a real shared transition → an umbrella
     (Contract, below): verstak_semantic_search(node_type="kriya", q=<before/after>)
  3. verstak_orient(lens="trace", focus=<phenomenon>) on the key ones → connected?
  4. A relay whose doer changes across a holon's edge → before Phase 3 find the
     other side and agree one sample with it; no other side → a vimarsha on
     the path
  5. verstak_orient(lens="tensions") → anything new?
OUT: cycles closed → Phase 3
```

Step 4 finds the other side by `methods/integrity.md`.

Operations: `methods/weaving.md`.

### Phase 3: risks and mitigation

**3a. Analysis.** For each kriya on the path, seven provocations: (1) another actor — what if unavailable? (2) another context? (3) a corrupted `upadhi` precondition? (4) scale — parallelism, concurrency? (5) an adversary — network down, disk full, a hung process? (6) the public boundary — exports, config/schema shape, protocol, serialization, compatibility exact? Can the kriya change and be checked without touching its neighbours — through which contract do they see it (`Contract`)? None → a risk. (7) state and history — isolation, retries, accumulated state, a rerun? Each threat → `verstak_add_vimarsha(genre="risk", vimarsha_of=<kriya>)`.

**3b. Mitigation — one risk at a time.** Read the context (`verstak_look` around the kriya) and the environment. Start from the kriya where the threatened decision is taken: update it, its carrier and the other touched nodes (`methods/writing.md`, Decision 1) — the same holds for a human's correction. Only what that repair cannot cover calls for:
- **a.** a compensating kriya or phenomenon that prevents or handles the failure;
- **b.** a `grundsatz` invariant applied via `upadhi` — only when there is no existing kriya to fix, together with the kriya that applies it and a carrier whose effect was measured; never the cheap substitute for repairing the deed. Born proposed (`chanda`; the owner puts it in force), with `arose_from` → this risk and `derived_from` → the principle it follows from. Carriers measured as working: a write the server refuses, a probe that runs, the method text read at the moment of the move. A nudge in a tool reply is not a carrier;
- **c.** deliberate acceptance — **the owner's decision**: prepare what is accepted, at what cost, how many actions run through it, and address it to them (`methods/writing.md`, Decision 3). Until then the risk stays `virodha`.

For a and b, link `addressed_by` from the vimarsha; acceptance ends by mode, not by arrow.

### Phase 4: delivery impulse

Only for graphs designing external systems (not a methodology or customer journey map), once all is designed, `anagata`, and idle.

1. **Put the work on a transformation** (above): `anga` to an existing one first; else a new one at `chanda`, proposed to the owner.
2. **Stage the flow**: staged delivery (test → staging → full) is ONE delivery transformation whose stages are sub-transformations (`anga`) ordered by `anantara`, each gathering its kriyas — the owner reads it as the release plan.
3. **Work runs in a case**: `verstak_case(action="at", node=<transformation>)`; none → `open_room` on the transformation's (or stage's) write.
4. **Set the work by reference** (`methods/lead.md`, `The assignment contract`; the specification kriya — `methods/architect.md`, step 5) — addressed to the `adhikarin` stewarding the holon (`steward` arrow) or the owner at strategic scale, never a `pratibimba`. Order comes from `anantara` and happens-before, not a list.
5. **Vimarshas only for what outlives the work** — a risk, a question of substance, an obligation to future actors — `posed_to` and anchored where the addressee orients (`methods/inquiry.md`, §1); one whose resolution moves the transformation is also its `anga`. A one-off task → `references/door-cases.md`, `One-off task`.
6. **The transformation's seed** (`methods/writing.md`, Decision 5).
7. Check vimarshas still calling and the holon's cases (`verstak_case(action="at", node=<holon>)`).
8. On a freshly accepted transformation, repeat `methods/integrity.md`: the decision may have moved the relays checked in Phase 2.

Out: an agent entering through the case or orient's `ACTIVE BIANHUA` knows what to do first. Cases call for work, vimarshas for thought; anagata kriyas don't call. **Next moment:** a stage ships → its kriya goes `vartamana` only on evidence (`methods/reality-audit.md`).

## Line of work vs relay

| | Line of work | Relay |
|---|---|---|
| Links | kriyas via `next` | phenomena via `ahara`/`utpatti` |
| Carries | a needle-question on each arrow | a state of affairs between kriyas |
| About | the order of actions | a thing's lifecycle |
| Read with | walking `next` | `verstak_orient(lens="trace")` on the phenomenon |

## Rules that bite while designing

- **Broken cycles** (trace gap, `leaked`, `relay-gap`) → `methods/weaving.md`, Operation 5.
- **Arrow legality** (`vollzug`/`grundsatz` are applied only via `upadhi`): `methods/writing.md`, Decision 2; **the boundary** (an observation or hand-off kriya, its phenomenon in the external holon): Decision 5. `leaked`/`relay-gap` at the boundary are modelling debt, not false alarms.
- **Naming, before/after, fat nodes, modes, batch order, `basis_version`**: `methods/writing.md`, at every write.

## Tension cheat sheet

`leaked`, `relay-gap`, `orphan`, `no-actor` → the decision tree in `methods/weaving.md` (for `no-actor`, the role test first: a machine without motivation is a phenomenon, actor → `upadhi`). Also:

| Tension | Fix |
|---|---|
| `lifecycle` (disconnected segments) | stitch via `next`, or trace to the gap |
| `unreachable` (upadhi not reachable by happens-before) | is the producer happens-before the consumer? |
| a fan (many arrows of one kind) | not "split" — name the middle level with its own coarse link (`methods/writing.md`, Decision 5; by kind: `methods/assembly.md`, step 3) |

## Contract — how to interact with it

A contract is usually a **kriya**: input (`ahara`), output (`utpatti`), context (`upadhi`), actor. It produces, consumes and uses not only things: an effect — a change in the system's state — is a phenomenon too (`sachverhalt`), the state after that the neighbour takes and a probe observes, beside the thing made when there is one; more often an effect than a thing, or both; other phenomena take `given_as` from the subject domain. Like implementations with a real shared transition make an umbrella kriya: its phenomena are the supertypes, the implementations its `contains` children with their own before/after, their phenomena `specifies` the supertypes — a fan in steps (`methods/writing.md`, Decision 5). No shared transition, no umbrella: one kriya over different implementations hides their own failures and limits. The contract carries what the sides would dispute — absent versus empty, order, fallback, compatibility; a sample with negative cases goes to both sides before work, its probe tells incompatibility apart rather than matching field names, and it replaces no live end-to-end acceptance. Observed or only declared is its kriya's epistemic mode; a divergence is a vimarsha. Modes and cases suffice — no new kinds of node.

**An endpoint is a special case** — a kriya, not text: a root `sinn` container ("API URL") holds endpoint phenomena (`sachverhalt`, attrs `method`, `path`); a kriya "Serving GET /path" takes the endpoint (`ahara`), produces the response (`utpatti`), actor the API client; `next`: caller → endpoint kriya → renderer.

**Reading a contract.** *A kriya:* `verstak_look` — its before/after, the relays across its edge with the neighbours' stewards, its flow (input, output, context, actor, what comes before and after) and its steps; `verstak_orient(focus=<kriya>)` — the same neighbourhood shorter, with tensions; `lens="trace"` on a kriya looks only backwards (are its preconditions available) — forward is refused; what consumes its output is the trace of its `utpatti` phenomenon; `lens="topology"` — raw `contains`/`context`, on an umbrella its branches. *A holon:* `verstak_orient(focus=<holon>)` — purpose and steward, its top-level deeds (what each takes and gives), neighbours with input and output, where it breaks: that is the holon's contract; `lens="tensions"`, `verbose=true` — pairs with each neighbour and its steward; `lens="vimarshas"` or `lens="bianhua"` focused on it — questions and transformations in its scope (0 or odd counts → vimarshas on kriyas passing through: `verstak_search(node_type="vimarsha", vimarsha_of=<kriya>)`); `lens="topology"` there is the raw net, not the contract. Between deeds of different holons: `lens="path"`. Similar deeds: `verstak_semantic_search(node_type="kriya", q=<before/after>)`. No lens reads a component's contract: model a component as a holon only when it is a boundary by nature — its own rhythm of change, its own agent.
