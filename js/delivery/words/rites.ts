// The delivery's ritual words (graph @nks/nks-dev, node #9341): the push and merge reminders the
// Claude Code plugin's hooks and the OpenCode plugin's rituals module add to a call's outcome, and
// the early start word of an unfinished onboarding. Each is the text of its sample in
// skills/verstak/references/establish-mcp-hooks.md and establish-mcp-harness-surfaces.md, held equal by
// js/tests/rituals-hook.test.mjs. The start word and the memory guard's refusal are PREPARE's (one
// text for the repository's hook and the delivery).
import type { Lang } from "../lang.ts";
import { FRAME_MARK } from "../protocol.ts";

export interface RiteWords {
  /** The heading of the AGENTS.md section the words lean on: it tells the body's language. */
  lifecycle: () => string;
  /** A push opened or updated a PR; check — the repo's self-check heading (our word cites the method instead). */
  push: (check?: string) => string;
  /** A repeated push into a branch with an open PR: nothing new shipped; check — as for push. */
  again: (check?: string) => string;
  /** A forge merge merged a PR, the trunk was pulled, or a push went straight to main or master; the holon is not named (one text). */
  merge: (holon?: string, ...heads: (string | undefined)[]) => string;
  /** The start while the cover names only the graph: no holon or role yet, onboarding unfinished. */
  early: (graph: string) => string;
}

export const RITES: Readonly<Record<Lang, RiteWords>> = {
  en: {
    lifecycle: () => "Persistence",
    push: () =>
      `${FRAME_MARK} Pushed, nothing shipped yet: self-review the diff, the vocabulary pass over the PR text; pick the review tier for the batch (verstak, methods/code-work.md, Cold review).`,
    again: () =>
      `${FRAME_MARK} Pushed again, every ref an update: self-review the delta; review once per finished batch; no PR open for the branch yet — open it (verstak, methods/code-work.md, Branch and worktree, Cold review).`,
    merge: () =>
      `${FRAME_MARK} Merged: the after-merge acts (verstak, methods/code-work.md, After merge) — weave, the map, modes on evidence not on merge, end by axis, reconcile, feedback, vocabulary; work tasked by another agent: the seed and delivery modes only.`,
    early: (graph) =>
      `${FRAME_MARK} Load the verstak skill (/verstak) and run its Start section before anything else. Onboarding unfinished: .verstak.yaml names graph ${graph}, no holon or roles yet — continue the folder onboarding from the holon and steward step; invent no numbers.`,
  },
};
