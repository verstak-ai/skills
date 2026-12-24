// The refusals of the ways-of-checking guard (graph @nks/nks-dev, nodes #12886, #12889; the mark —
// #14574): only the seat of the holon's steward role creates, edits and deletes the ways of
// checking what was made — the kriyas marked `slice:agents` with the stage `verify`, and the former
// `slice:reality`.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

export interface RealityGuardWords {
  noSeat: (realm: string) => string;
  notSteward: (heldKarta: string, target: string, steward?: string) => string;
}

export const REALITY_GUARD: Readonly<Record<Lang, RealityGuardWords>> = {
  en: {
    noSeat: (realm) =>
      `Refused: writing a way of verification (slice:agents with the stage verify, or slice:reality) in ${realm} requires holding the seat of the holon's steward role (${tool("stand")}). An agent without access to the folder and its runtime poses a question to the steward via ${tool("add_vimarsha")}.`,
    notSteward: (heldKarta, target, steward) =>
      `Refused: your role #${heldKarta} is not the steward of ${target}${steward ? ` (the steward is #${steward})` : ""}. Only the holon's steward, with access to the folder and the runtime, creates and edits the ways of verification (slice:agents with the stage verify, slice:reality); pose a question via ${tool("add_vimarsha")}${steward ? ` with posed_to="#${steward}"` : ""}.`,
  },
};
