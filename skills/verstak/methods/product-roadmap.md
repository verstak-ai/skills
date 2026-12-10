# product-roadmap — a product roadmap derived from issues and PRs through the graph

**Use when:** the question is what a product should do next and its issues and PRs are the evidence — a GitHub repo or a multi-repo product (an org, or repos forming one product). Phrases: "build a roadmap from issues/PRs", "what should this repo do next", "roadmap for my org", "multi-repo roadmap", "quick roadmap", "roadmap teaser". Needs the `gh` CLI and the `verstak_*` tools.

You play the maintainer: a verified ground of the present product, a weighted backlog taken in as external text, and the graph surfacing *the directions the project is actually moving in* — not a flat list of tickets.

```
frame + graph bootstrap  →  model the current product (the vartamana ground)  →
harvest milestones + issues + PRs  →  weigh by author  →  write to the graph (shabda intake)  →
assembly (transformations: figure on ground)  →  render (graph + markdown + HTML)  →  verify
```

Composes `methods/entry.md` and `methods/writing.md` (read the codebase, set up graph and holon), `methods/intake.md` (the spine of Step 5) and `methods/assembly.md` (the heart of Step 6); adds the GitHub **adapter** (Steps 3–4) and the **render** (Step 7). `references/product-roadmap-self-checks.md` is the gate Step 8 runs; nothing is published without it.

## Commitments — hold them through every step

- **Figure on ground.** Issues and PRs are the *delta*: model the existing product first as a verified `vartamana` ground, apart from the `kalpita` / shabda backlog, so every direction transforms something real.
- **Use the graph's leverage, not just its text**: roles with real arrows, figure on ground as a legal link, key flows as a relay, structural risks from tensions. Prose claims are carried by edges (claim-audit mode, `methods/integrity.md`).
- **One product, even across many repos**: one scope for the run, not a required common holon; the repos are told apart as subsystems, the cross-repo flow is the headline — never N stapled roadmaps. Confirm the repos in scope.
- **Read and refresh, never re-seed**: refresh an existing graph **in place** (locate before every write, add only the new, close what shipped); a missing one is *proposed*. A snapshot of the present, not a journal.
- **Accurate before impressive**: a thin backlog stated, cut-offs declared, superlatives only over computed sets, every cited primitive verified.
- **Reference discipline.** `#N` only for real GitHub numbers; multi-repo: the full repo key on every reference (`backend#1`) — no home-made abbreviations, groupings, ranges or bare `#N`. Graph seqs take a non-repo prefix (`VERSTAK#1120`). Directions are `D1`/`D2` or named.

## Prerequisites

- `gh` authenticated (`gh auth status`); target repos accessible.
- **A local checkout of every repo in scope** (`git clone --depth 1`; private: `gh repo clone`) — Step 2 reads real code; `gh` metadata alone short-changes the product.
- Delegation as the door's `Work goes to subagents` says; here harvesting and rendering may go to a `worker`, reading code to a `reader`, editing many nodes by a decision made to a `weaver` on its own satellite bridge, in the run's case. Results pass as **files on disk** with short confirmations and paths (large returns drop the connection); check a step by its artifact, not its report.

## Step 1 — Frame and bootstrap

- Fix the target — one `owner/repo` or a set (an org, or a named list) — and the product boundary in one line.
- Find the graph and the product's boundaries (`verstak_realm` list; `verstak_orient` / `verstak_semantic_search`): exists → incremental refresh; missing → propose, create only on the go-ahead.
- **A product's own graph is the product**, with no holon over all its subsystems: the run's focus is the graph or one of its top-level holons by subject. In a wider graph a product holon may stand as one of its real top-level neighbours with its own boundary; nearly everything under it with a few orphans beside it is a root in disguise. The top level is 5–7 independent holons by real distinctions, none empty for the count (`methods/writing.md`, `Fifth: part of what?`). A root found → name it and propose lifting its children with their arrows kept; never restructure an existing graph silently.
- Never write `AGENTS.md` into a repo whose ownership you are only playing.

## Step 2 — Model the current product (the vartamana ground)

**Read what IS:** README and docs (the claim); CHANGELOG and `gh release list` (what shipped, current version); code structure (subsystem boundaries, entry points, route tables); config (flags, env); API surface (endpoints, CLI commands).

**Seed the ground as An/Va/Up — `anumita` · `vartamana` · `upeksha`: inferred by reading, in effect, accepted —** apart from the backlog. Reading README, docs and code sees the content, not a run: the ground's epistemic mode by reading is at most `anumita` (`methods/writing.md`, Decision 3):

| What you read | Node | given_as | modes |
|---|---|---|---|
| a subsystem (crawler, indexer, auth, storage) | **holon** | — | (a boundary) |
| an existing capability ("full-text search") | **phenomenon** | vollzug / sachverhalt | An/Va/Up |
| a domain object (Bookmark, Library, User) | **phenomenon** | bildung / sinn | An/Va/Up |
| a key flow the product runs today | **kriya** | — | An/Va/Up |
| a shipped fact confirmed by a release | phenomenon | sachverhalt | An/Va/Up — a release note is the maintainer's word, not an observation |

- In a product's own graph the subsystems are independent top-level holons; in a wider graph they may sit under a real local product holon (`contains`). Capabilities and objects live in their subsystem. **Multi-repo:** mark the repositories with `attrs.repo`; the subject sets boundaries and nesting, not the number of repos.
- **Grounding:** the real primitive in `attrs.source_ref` (module path, flag, endpoint, release tag; repo-qualified) — the **exact** symbol at that path, where behaviour is **implemented** not read, **executable over doc prose**, versions from the **manifest**. No citable primitive → a guess: downgrade or drop. A feature request is backlog, not ground.
- **Scope:** a map the maintainer recognises as "my product", not a reverse-engineering.
- **Actors — role test first (`methods/writing.md`, Decision 2b).** Two layers, never collapsed:
  - **Runtime operators** — who acts on or is served by the live system, from the **ground** (they rarely write issues): external consumer → `agantuka` 客; internal operator (admin, moderator, staff) → `adhikarin` 能, an *active* actor, not a "served" party. Workers / CI / cron are a ⚙️ phenomenon (`upadhi`), not a role — never promoted to silence `no-actor`.
  - **Development drivers** — who authors the backlog (the only layer the harvest shows): the maintainer → `svatantra` 主 (a person who works in this graph is `svatantra` whatever the scope, `methods/writing.md`, Decision 2b; `adhikarin` only for an agent with a delegated scope); a drive-by contributor → `agantuka`.

  The narrower the contributor circle (solo = one 主), the more the actor signal hides in the runtime layer. A zero-arrow role is theatre: wire or drop it; every role carries `manifested_as`.
- **Key flows as a relay:** each key-flow kriya `ahara`s what it reads and uses up, `utpatti`s what it writes, in a `next` sequence — the spine that makes structural risks computable. **Multi-repo:** a kriya in repo A produces a *hinge phenomenon* (shared table, API contract, published artifact) a kriya in repo B consumes; hinges prove one product.

## Step 3 — Harvest milestones, issues and PRs

`gh`, JSON, **three sources** — the maintainer's committed plan (milestones / Projects board) is the strongest single signal.

- **Multi-repo:** every repo in scope, items tagged by repo, coordinated work as one cross-repo theme.
- **Milestones first:** `gh api repos/OWNER/REPO/milestones?state=open`, then the issues of every non-"Backlog" milestone; **read each description** (goals without issues). Also Projects boards and pinned "roadmap" issues.
- **Issues:** `gh issue list --state open --limit N --json number,title,body,author,labels,reactionGroups,comments,milestone,createdAt,updatedAt`
- **PRs (open + recently merged):** `gh pr list --state all --limit N --json number,title,body,author,labels,state,milestone,additions,deletions,createdAt,mergedAt`
- **Authorship of the selected:** `gh api repos/OWNER/REPO/issues/NUMBER --jq '{number, author: .user.login, authorAssociation: .author_association}'`; for a PR, `pulls/NUMBER`. `gh issue/pr list --json` has no such field. The API refused → name the gap, never invent the weight.
- **Selection is a UNION, the cut declared and logged:** (a) every milestone issue, (b) every one labelled accepted/approved/roadmap, (c) top N by reactions / comments, (d) the N most recently active, (e) contributor PRs. Reactions alone drop decided work; don't window PRs to the newest N (a long-open maintainer PR is a strong signal).
- **A thin backlog is a fact:** invent nothing; the ground plus the merged-PR trajectory (`gh pr list --state merged`) carry the roadmap — say so.
- Per item: number, title, truncated body, **verified author login + authorAssociation from the API**, labels, milestone, engagement, linked issues, state.

## Step 4 — Weigh by the author's role

| authorAssociation | weight | note |
|---|---|---|
| OWNER / MEMBER / COLLABORATOR | high | the maintainer's voice |
| CONTRIBUTOR | high | has merged work — real |
| FIRST_TIME_CONTRIBUTOR / FIRST_TIMER | medium | judge by content and engagement |
| NONE (issue) | medium | a user's need — keep it if it has substance |
| NONE (PR with no linked issue) | low | drive-by; only with real engagement |

Raise for engagement and `accepted`/`roadmap` labels; lower duplicates, `wontfix`, bots, dependency bumps. **Milestone membership outweighs reactions.** **Authorship from the API, never inferred.**

## Step 5 — Write the backlog (shabda intake + roadmap additions)

**Run `methods/intake.md` over the harvest** — Steps 3–4 are its adapter (content, form, provenance, authority per item). The maintainer's own commitment is their word, not a `kalpita` claim awaiting a check; it sets no will in this graph (`Roadmap additions`, modes).

**One departure from intake's table:** a feature request lands as a **phenomenon** (a wanted capability, sinn/bildung) or a seed **kriya** (`anagata`/`chanda`) — not a bianhua; directions are discerned in Step 6.

| Source item | Node |
|---|---|
| a merged contributor PR | what it changed: the phenomenon it produced or changed, the modes of the kriya it moved; a new **kriya** only for a repeatable transition (the test of `references/door-cases.md`, `One-off task`) — never one per PR (`methods/reconcile.md`, pass 2) |
| an open contributor PR | the change it proposes, on the node it changes, `anagata`; a new kriya by the same test |
| a low-weight drive-by PR | skip it — or a low-priority phenomenon, marked |

**Roadmap additions:**

- **Anchor every item to its subsystem** (`context` / `vimarsha_of` → the Step 2 holon or the capability it extends). No home → under-modelled ground (back to Step 2) or new ground — say which. A cross-repo theme anchors by its own subject and links every subsystem it touches, needing no common parent.
- **Dedupe against the GROUND too:** a request matching a shipped capability is "improve X", never "add X" — name the real remaining gap. The GitHub reference (number, author, weight) stays in the harvested source slice for the render; the node's provenance goes in `reasoning` and the case, not `attrs`.
- **Modes as they stand now:** a backlog item, milestone-committed or speculative, is `anagata` + `chanda` (the milestone is evidence in the source slice and ranking weight — not `attrs`, not will); the ground stays `vartamana`, its epistemic mode as Step 2 set it. **`adhimoksha` only from what the graph's owner said** — a milestone's setter may not hold this graph (`methods/writing.md`, Decision 3).
- **Each backlog kriya's `actor`** is the verified author's dev-driver role, never a runtime actor — ownership as an edge.

## Step 6 — Assembly (discern the directions)

Run `methods/assembly.md` over the seeded graph; the directions' names and teloses go as its step 5 says — playing the maintainer is no act of acceptance. Risks stay risks.

- **Refresh reconciles:** update directions that hold; add one only for a new theme; a shipped one goes to the telos check and the owner's card (`methods/assembly.md`, `Telos check and re-assembly`) — shipping releases (`visarjana`) nothing by itself. Never a twin.
- **Figure on ground as a real arrow:** the leading kriya reaches a ground capability via `upadhi` / `context` — never `ahara` from the bianhua (forbidden). No ground touched → new ground (say so) or an under-modelled Step 2.
- **Structural risks from tensions** (`verstak_orient(lens="tensions")`): a capability with no producing flow, a relay gap, an action without a role. **Multi-repo: a cross-repo dead recipe or relay gap is the top finding.** Fix pure modelling artifacts in place.
- **Two axes per direction:** **driver** (maintainer-led and committed / contributor-led awaiting review / community-requested, no owner) and **runtime target** (consumer 客 or operator 能). Don't collapse them; on a solo product directions differ by target. Ownership is a graph fact: `anga` kriyas carry `actor` → the driver, else "inferred".
- **A coherent high-signal community theme earns a direction** without committed work; a deferral is marked "deferred, but real", never dropped silently.
- **Milestones whole:** a committed near-term milestone is a direction listing **every** open issue (a ranked top N names the total and the rest); no telos claims completion from a partial list. Every OPEN milestone listed; "Backlog" whole or "sampled". A committed maintainer issue never yields to a lower-signal one on the same theme.
- **Every `anantara` has evidence** (issue/PR or maintainer statement); your inference is a hedged `kalpita` heuristic. Work in flight means *sequenced after*, not blocked.
- **Name directions in the audience's language** — they become the owner's headings.

## Step 7 — Render (lead with the assembled picture)

The assembled picture and what the graph found go on the first screen. Three artifacts:

1. **The graph** — `verstak_orient(lens="bianhua")`; the HTML renders it (spine + directions in dependency order + risk flags).
2. **`roadmap.md`**, in this order:
   - **"The product, assembled"** — subsystems by subject, each repo named where it lives + the cross-repo spine, a sentence or two.
   - **"What the graph found"** — structural risks, each with its joint.
   - **"Next 3 moves"** — 3–5 lines.
   - **"What this product is today"** — the ground, every line cited.
   - **"How it works today"** — one key relay traced end to end (`lens="trace"`).
   - **Directions** in `anantara` order: capability extended, telos, leading items (verbatim titles + references + author weight), driver **and** runtime target (客/能), the `anga`, open risks, what it unblocks.
   - **"Reading the field"** — driver roles (+ targets), structural risks, the figure-on-ground map; every graph term glossed on first use.
   - **"Signal audit"** — top OPEN issues by reactions and comments (numbers + basis), each included / deferred / out-of-scope, threshold named; thin backlog → a trajectory table (merged-PR counts per repo + themes). Exact numbers.
3. **`roadmap.html`** — copy `templates/roadmap-template.html` and replace ONLY its `ROADMAP` data object (schema at the top of its script block); never hand-write the page. It escapes all text — paste titles verbatim. **Multi-repo:** fill the `repos` URL map, set `repo:'KEY'` on every driver/signal reference and `directions[].repos`; free references `KEY#N`, seqs `VERSTAK#…`. Single repo: omit `repos` (links via `repoUrl`).

Render in the audience's language. **PR state:** separate review / rebase / merge by draft + mergeability + CI + reviews; recommend the action removing the *binding* constraint; `mergeable=null` → re-query once, then "mergeability pending"; `mergeable=true` ≠ ready, ≠ "conflicting"; an OPEN PR is never "shipped"; never lump states in one line. **No uncomputed superlatives.** **Coverage is what the data/code path does**, not what a config or UI lists.

## Step 8 — Checkpoint and verify (fail loudly)

A run that dies silently and hands back nothing is the worst outcome.

- **Checkpoint as you go:** each stage's raw output (`milestones.json`, `issues.json`, `prs.json`, the skeleton) into `--out`, so a late failure leaves recoverable state.
- **Verify the write:** artifacts non-empty, required sections present; otherwise say so loudly and fix.
- **Run every check in `references/product-roadmap-self-checks.md`.**
- **Small returns:** files on disk + a short confirmation with paths.

## Quick mode — the teaser

Triggers: `--quick`, "quick roadmap", "give me the gist", a first look. A one-screen teaser in a couple of minutes instead of the full run (tens of minutes), then offer the full run:

1. **Frame** (Step 1).
2. **Light ground** — subsystems, the cross-repo spine, a few capabilities and objects, primitives cited; seed only the spine + one headline tension.
3. **Trajectory** — merged-PR themes / the committed milestone; no full harvest or weighting.
4. **Top 3 directions + one headline structural risk.**
5. **Render the lead only** — the graph view + 3–5 lines (*what this product is · what the graph found · next move*) + "this is a teaser — run the full roadmap for the whole picture".

Every commitment still holds: shallower, not sloppier.

## Output contract

A cited `vartamana` ground apart from the deduped shabda backlog; the transformation map as the roadmap, every direction anchored in the ground; `roadmap.md` + `roadmap.html` written locally; all self-checks pass.

Next moment: the user adopts a direction → `methods/integrity.md` on that transformation.
