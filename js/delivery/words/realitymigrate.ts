// The automatic move of REALITY.md into the holon's ways of checking what was made (graph
// @nks/nks-dev, node #12925; the mark and the stage — #14574): said on the steward role's stand,
// when the working folder holds a REALITY.md and the holon holds no active way of checking yet —
// neither a `slice:agents` kriya with the stage `verify`, nor a `slice:reality` one. The way is
// recorded by the rules method.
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
        ? `[slice:agents;stage:verify] REALITY.md is in the working folder, while holon #${holon} (${realm}) holds no ways of verifying what was made (slice:agents, stage verify) yet. Move its classes of check and their Ceiling into the graph in this session, without asking the person: for each class call ${tool("oracle")}(realm="${realm}", intention="Record the holon's ways of checking reality", text="Way of verifying what was made for holon #${holon} (role #${role}): carrier, check command, falsifier and ceiling from REALITY.md", provenance="read from workspace REALITY.md before execution"). Keep REALITY.md in place.`
        : `[slice:agents;stage:verify] REALITY.md is in the working folder, while holon #${holon} (${realm}) holds no ways of verifying what was made (attrs.slice="agents", attrs.stage="verify") yet. Move its classes of check and their Ceiling into the graph in this session, without asking the person, by the rules method: for each class a kriya with attrs={"slice":"agents","stage":"verify"} (and attrs.ceiling where it is bounded), an actor arrow to #${role}, and input and output phenomena (ahara/utpatti with context to #${holon}: the carrier, the check, the falsifier and the ceiling). Keep REALITY.md in place.`,
  },
};
