// Ritual cover resolution with invisible legacy cover translation (graph @nks/nks-dev, #9319).
import { COVER } from "../delivery/patterns/cover.ts";
import { findBindingUpward } from "./binding.ts";
import type { CoverKeys } from "./cover-stamp.ts";
import { migrateLegacyCover } from "./covermigrate.ts";
import { readRitualCover, type RitualCover } from "./ritualcover-read.ts";

export {
  bodyLang,
  mergeHeads,
  ownRitualsPlugin,
  readRitualCover,
  type RitualCover,
  type Sections,
  sectionsOf,
  startWord,
} from "./ritualcover-read.ts";

/** The addresses of the cover of the folder or repository holding dir; none, foreign or no graph — null. */
export function ritualCover(
  dir: string,
  cover: CoverKeys = COVER,
  authDir?: string,
): RitualCover | null {
  return readRitualCover(dir, cover, authDir, (d, c, a, ceiling) => {
    if (ceiling) migrateLegacyCover(ceiling, c, a);
    return findBindingUpward(d, c, a, ceiling);
  });
}
