// The narrow profile of one launch (graph @nks/nks-dev, node #14720): what a call may ask, and
// the words every turn of its run is briefed with — the first, a repeat, a continuation.
import type { NarrowBriefMode } from "../delivery/index.ts";
import { devOracleCapabilities } from "../shared/dev-oracle.ts";
import { narrowBriefMode, parseCapSet } from "../shared/mediator-lifecycle.ts";
import type { Launcher } from "./orchestra-launcher-types.ts";
import type { Run } from "./orchestra-run-types.ts";

const PROFILE = "oracle,collab" as const;
/** The harnesses whose half finds its launch in the registry (shared/bb-profile.ts). */
const PINNED = new Set(["pi", "opencode"]);

/** The profile a call asks for its launch, or the refusal of one this offer cannot give: a
 * launch that would silently rise broad is not made. */
export function askedProfile(
  asked: unknown,
  own: Launcher,
  harness: string,
): { profile?: Run["bb_capabilities"] } | { code: string } {
  if (asked === null || asked === undefined) return {};
  const caps = parseCapSet(typeof asked === "string" ? asked : "");
  const known = caps.size === 2 && caps.has("oracle") && caps.has("collab");
  if (!known || !own.harnesses[harness]?.bb || !PINNED.has(harness))
    return { code: "capabilities_not_offered" };
  return { profile: PROFILE };
}

/** The run's own profile over the folder's: its bridge is narrowed by the same order. */
export const runBriefMode = (run: Run, authDir: string): NarrowBriefMode | undefined =>
  narrowBriefMode(run.bb_capabilities ?? devOracleCapabilities(run.worktree, authDir));
