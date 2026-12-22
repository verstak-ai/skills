// The automatic move of REALITY.md into the holon's reality-check kriyas (slice:reality, graph
// @nks/nks-dev, node #12925): said on the steward role's stand, when the working folder holds a
// REALITY.md and the holon has no kriya with attrs.slice="reality" yet.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

export interface RealityMigrateWords {
  /** narrow — the oracle's narrow profile: each rule is recorded through the oracle, not raw tools. */
  notice: (realm: string, holon: string, role: string, narrow?: boolean) => string;
}

export const REALITY_MIGRATE: Readonly<Record<Lang, RealityMigrateWords>> = {
  en: {
    notice: (realm, holon, role, narrow) =>
      narrow
        ? `[slice:reality] REALITY.md is in the working folder, while holon #${holon} (${realm}) holds no reality verification rules (slice:reality) yet. Move its classes of check and their Ceiling into the graph in this session, without asking the person: for each class call ${tool("oracle")}(realm="${realm}", what="Reality verification rule for holon #${holon} (role #${role}): carrier, check command, falsifier and ceiling from REALITY.md", why="Record contour reality verification rules", provenance="read from workspace REALITY.md before execution"). Keep REALITY.md in place.`
        : `[slice:reality] REALITY.md is in the working folder, while holon #${holon} (${realm}) holds no reality-check kriya (attrs.slice="reality") yet. Move its classes of check and their Ceiling into the graph in this session, without asking the person: for each class a kriya with attrs.slice="reality" (and attrs.ceiling where it is bounded), an actor arrow to #${role}, and input and output phenomena (ahara/utpatti with context to #${holon}: the carrier, the check command, the falsifier and the ceiling). Keep REALITY.md in place.`,
  },
};
