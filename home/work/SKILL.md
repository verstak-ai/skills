---
name: work
slash: true
description: "Default for every session: the main agent's full task and watch loop — start, post-compaction recovery, isolated worktree, red-before-code, subagents, terminal reality ladder, five-step post-merge closure, and watch tacts through the oracle and case secretary. Triggers: 'work loop via the oracle', 'watch via verstak_oracle', 'code through the oracle', work loop, mediated watch."
---

# work — main-agent task and watch loop

Use the oracle for knowledge and the secretary for coordination at every tier, even when other tools are listed. Reuse an existing seat.

If a mediator is missing, times out, fails or runs out of model tokens, read `direct`.

Start the next task with the mediators again.

## 1. Session start and two-step post-compaction recovery

1. **Binding and seat.** Read `.verstak.yaml` for the graph, project and role. Before your first graph write, case move, or watch round, call `verstak_stand(realm=..., karta=..., model=...)` once per session if no seat was returned — the recovery after compaction (step 3) is its one repeat, and a reading session takes no seat. Preserve the launch fields, including the working directory and invitation when supplied:
   - the bridge registers your seat (asking the server for the case secretary's protection when `verstak_collab` is open) and returns **the rules of this stage** — the project's first, then the **human's personal rules and ways** (`mind`); both rank below the repository's explicit rules and linters, and the rules of a later stage come before its first call;
   - inside BB, never launch a watchdog, even if an older bridge prints the command. It blocks the next turn. Let the orchestrator, harness or bridge wake this thread, or use `bb verstak attach` when the reply calls for the plugin. Outside BB, if `verstak_stand` prints a background watchdog command for your harness (Claude Code, Antigravity `agy`), launch it in the background; never run `sleep` polling loops in your main turn — they deafen the session.
2. **Orient before acting.** Start from the graph, not code guesses:
   - ask `verstak_oracle` for the subject area map, prior decisions, rejected paths, affected neighbors, and active reality-verification rules;
   - check active cases, assignments, and open questions for your role via `verstak_collab`.
3. **Two-step recovery after context compaction.** A compaction summary is a pointer, never evidence:
   - reload `verstak` and read **oracle**, **work** and **collab**;
   - once that reread is done, lift the local post-compaction write gate with `verstak_stand(realm=..., context_restored=true)`. Restore the rules on your held seat **without `take`**. On a satellite, repeat `verstak_stand(realm=..., karta=..., satellite_of=<caller's seat>)` with the original caller and no `name`. On a regular bridge use `verstak_stand(realm=..., karta=..., name=...)` with your existing name;
   - re-verify load-bearing decision grounds via `verstak_oracle` and active cases via `verstak_collab` before your first edit.

Read each answer before the next call. On timeout use the fallback immediately for this task. If a write may have landed, read back the result before supplying only what is missing. Never retry a balance refusal. Tell the person once with the reason and links supplied, then follow the fallback within the same permissions.

In a headless run a text-only answer can end the process. While work can proceed, follow a progress line with the next tool call in the same turn.

## 2. Before code: five questions, personal way check, live blocker probe, and red-before-code

Hold five answers from `verstak_oracle` and the codebase before editing files:
1. **Where the seam runs:** name the intended edit and its subject to the oracle and ask which neighboring areas and roles it touches. The answer comes from its reply, not from your judgment that the task is local:
   - the oracle named a seam → open **integrity** and, before the first edit, give each seam pair one outcome: `ready`, `question`, `wake`, `graph-gap` or `unknown`. Write the pairs with their outcomes as lines in the change's case, also before the edit: that is where the reviewer reads them;
   - "the task is local" holds only if the reply says outright that neighbors were looked for and none found, and then only for what is recorded: a handoff to a neighbor you meet in the code and not in the graph is a seam. Record it as a connection in the same move, before you edit any description: the neighbor's action takes what is handed over, and that action names its actor. A recipient named only in a description is not recorded. You saw one side only, so mark the action as inferred. You don't know the actor → leave the action without one and ask whoever answers for the neighboring area; the pair stays `question` until they answer. Then open the card of what is handed over, check that the taking action stands among its connections, and give the pair its outcome as above;
   - the seam wasn't worked out, or the reply is silent on neighbors → remove the cause if it is yours (name the subject of the edit, take your seat) and ask again. Still nothing → walk **integrity** yourself.
2. **The "before → after" transition:** what concretely changes in behavior or state; if you cannot state it in one line, the task is not yet understood.
3. **Failure cost:** what breaks if this is wrong, and how loudly.
4. **Reversibility and sanction:** a branch, commit, or graph record rolls back cheaply; data resets, migrations, `--force`, public releases, and any action outside the repository require **prior human permission** (place a choice card via `verstak_collab` while proceeding with reversible independent work; an unanswered card is no permission).
5. **Project direction:** which goal or transformation of the area this work advances.

Three mandatory moves before the first code edit:
- **Check the human's personal way:** if `verstak_stand` (or a `verstak_oracle(realm="mind", ...)` check) surfaced a step-by-step way for this kind of task, show the steps where only the human reads them — *"you usually do this as: 1, 2, 3 — shall I follow that?"* (repository rules outrank personal ways; full personal-memory practice, ownership split, privacy, and delegate provenance: **oracle** §5).
- **Probe any claimed blocker live:** never call work "blocked" from an older note without one live probe; if the blocker holds, place a wait on the responsible neighbor via `verstak_collab`.
- **Mark transitions in the graph and see red before code:**
  - record planned transitions and surfaced risks via `verstak_oracle` before editing code so neighbors see work in flight (keep the one-off task itself in its case via `verstak_collab`, never as a task node);
  - for any promised behavior (bug fix or feature), name an executable falsifier **before writing code** and watch it fail red on the old build (or explicitly record why no red state existed).

## 3. Worktree, iteration, subagents, and consequence-based review triage

- **Dedicated worktree per batch:** from a fresh `git fetch origin main`, create an isolated branch and worktree `.worktrees/<branch>`; carry one coherent batch in one branch and one PR. Iterate only affected module checks while editing, and run the full repository gate (`make check` or the gate in `AGENTS.md`) once on the merge candidate.
- **Delegate volume to subagents, keeping decisions and acceptance yourself:**
  - **`worker`** — volume code, builds, or background waiting on slow CI/rollouts; when the errand writes to a case, open a child case via `verstak_collab` and start the brief with `verstak <graph> <role> case #N`, target nodes, and positive plus negative verification probes;
  - **`oracle-architect`** (on a strong harness model, with its `--satellite --capabilities oracle` bridge) — cross-team design, affected-neighbor wavefront checks, and heavy two-way code-to-graph reconciliation at the end of a large wave (never delegate owner-will acts; check its synthesis and updated nodes via `verstak_oracle`);
  - **`reviewer`** — one cold review of the finished batch. Its brief carries what `collaborate-delegation`, `What a review brief carries`, lists, and nothing beyond it;
  - **`verifier`** — independent cold reality acceptance on the canonical carrier (never self-accept your own non-trivial behavioral claims).
- **Self-review and consequence-based review triage before merge:**
  - before opening or updating a PR, read `git diff origin/main...HEAD` yourself (dead pointers, tool-surface drift, fragile error handling, edits outside scope, files growing past `150` lines);
  - start the triage with the findings about the graph, before any code: a broken handoff, a taking action or its actor missing, a seam pair you lack. Each closes with a connection in the graph (**integrity**), and fixing the code doesn't close it. The oracle refuses the record → **oracle** §1. One left open is named to the person, with whose answer it waits for;
  - triage every other review finding **by its real-world consequence**, not its severity label: a defect in what a person sees or production data corruption is fixed and verified **before merge**; a narrow edge window with no user-visible harm may be recorded as a bounded risk via `verstak_oracle`; a stylistic preference without a defect holds no merge (record via `verstak_oracle` if worth keeping).

## 4. Terminal reality ladder

Before saying "done", "works", or "verified", climb four rungs. **reality-audit** carries each claim through them; every rule below binds there too, also where its text is shorter. The oracle's answer names the rules — that is memory; the verdict rests on what you ran and saw.

1. **Freeze load-bearing claims** by contract precedence: latest owner correction → accepted specification → public API / schema / tests → doer's paraphrase (a paraphrase is never the contract).
2. **Name each claim's canonical carrier and falsifier:** query `verstak_oracle` for the area's reality-verification rules (and `REALITY.md` where kept); cover boundary equivalence classes (`empty`, `missing`, `malformed`, both sides of thresholds). Record any new verification way via `verstak_oracle`.
3. **Run the ladder, stopping at the first failure:** build or deploy the canonical shipped artifact first (scratch builds and mocks cap at `provisional`), then exercise the changed public path, the exact prior falsifier, and affected regressions. Any non-zero exit code is not `verified`, even on mixed green output; any edit after building requires re-running the tail. **For deployed services with background loops** (delivery queues, workers, timers), always inspect post-startup background-pass logs to confirm the loop actually ticks without errors.
4. **One honest verdict per claim:** `verified` (always naming the observation ceiling), `provisional`, `contradicted`, or `blocked` (quoting the blocker verbatim). Pass the executed run, cold `verifier` verdict, and ceiling into `verstak_oracle`'s `provenance`, then read back what that last call recorded before you say the word (**oracle** §1).

## 5. Five-step post-merge closure and watch cycle

**A push or open PR shipped nothing** — graph states describe what `main` and live carriers actually carry. Merge your own PR only with the sanction the stage's rules and `AGENTS.md` give. Immediately after merge (and rollout, when in scope), run all five closure steps:

1. **Reconcile code and graph via `verstak_oracle`** (run the reconciliation yourself as a series of quick reads and single writes and name what is unverified `not_established`; on a large batch the volume may go to `oracle-architect`): update touched transitions, advance statuses only as far as witnessed on carriers, close answered questions, and ensure rejected branches are recorded. Whether a transformation reached its aim is the owner's card, never your closing. On work someone else set, return the evidence and leave the closing of their decisions and the weave to them.
2. **Deliver and tidy cases via `verstak_collab`:** record the outcome line naming carrier and observation ceiling, propose closing cases you led, and leave every case where no move of yours is awaited.
3. **Clean up only your own machine traces:** remove your worktree (`git worktree remove`) and merged branch (`git branch -D` after confirming `MERGED` and matching head), and delete your own named temp/scratch files. **Strict ban:** never touch orchestrator worktrees `.worktrees/orchestra-*` (sibling agents live there!) and never run unfiltered `docker system/image/volume prune` or `git clean` outside your own tree.
4. **Tool and method reflection:** if a method, tool description, or mediator slipped or misstated the surface, record a reproducible five-part counterexample by **feedback** (**feedback**: the installed edition first), through `verstak_oracle` as in **oracle** §5 (zero entries on a smooth run is normal).
5. **Report in the human's domain language:** concise summary citing node/case refs, branch/PR, and walked relations, free of wire jargon.

### Watch tacts under `verstak_collab`

When standing watch on a live channel under `verstak_collab` (a seat the server doesn't screen gets no `steer` and no digest: triage the frames yourself, **collab**, its opening):
- **Urgent signal (`steer` from the secretary, direct human word, blocking peer answer or divergence, CI or live failure)** switches immediately into a **work tact**: restate uptake via `verstak_collab`, mark intent via `verstak_oracle`, and drive to a verified outcome — a signaled turn never ends as a plan without action. An unclosed verdict keeps the work open; an assignment that comes back to you again goes up to whoever set it, with what blocks it. Handing the watch over, leave the seat standing.
- **Quiet duty tact (attention wake or non-urgent digest)** spends **at most one bounded quality step** on the first non-empty rung: (1) open answers or lines in your cases via `verstak_collab` → (2) graph lag behind code via `verstak_oracle` → (3) health of live carriers in your area → (4) recording a deferred tool counterexample. If all four are clean, re-arm channel listening and stay silent — never post "nothing changed" status noise.
