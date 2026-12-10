// The refusals of the reality-check guard (slice:reality, graph @nks/nks-dev, nodes #12886, #12889):
// only the seat of the holon's steward role creates, edits and deletes its ways of checking reality.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

export interface RealityGuardWords {
  noSeat: (realm: string) => string;
  notSteward: (heldKarta: string, target: string, steward?: string) => string;
}

export const REALITY_GUARD: Readonly<Record<Lang, RealityGuardWords>> = {
  en: {
    noSeat: (realm) =>
      `Refused: writing a slice:reality node in ${realm} requires holding the seat of the holon's steward role (${tool("stand")}). An agent without access to the folder and its runtime poses a question to the steward via ${tool("add_vimarsha")}.`,
    notSteward: (heldKarta, target, steward) =>
      `Refused: your role #${heldKarta} is not the steward of ${target}${steward ? ` (the steward is #${steward})` : ""}. Only the holon's steward, with access to the folder and the runtime, creates and edits slice:reality nodes; pose a question via ${tool("add_vimarsha")}${steward ? ` with posed_to="#${steward}"` : ""}.`,
  },
};
