// A compacted dsh session keeps its role (the pattern of opencode/compaction.ts): dsh
// runs the summary as its own LLM request with no hook to instruct, so the word about
// the role goes to the live session as one next-turn message after compaction/end.
// The seat is read from the hold record of the standing the session heard; without a
// record the word is bare — the role unnamed, the instruction to reread stays.
import { readFileSync } from "node:fs";

import { COMPACTION, COVER, ORACLE_WORDS } from "../delivery/index.ts";
import { words, wordsIn } from "../shared/lang.ts";
import {
  isNarrowMediatorCaps,
  parseCapSet,
  resolveEffectiveCaps,
} from "../shared/mediator-lifecycle.ts";
import { ritualCover } from "../shared/ritualcover.ts";
import { holdFilePathOf } from "../shared/standings.ts";

export interface Place {
  realm: string;
  karta: string;
  name: string;
}

/** The seat of the standing the session heard, from its hold record; null — unknown. */
export function placeOf(authDir: string, key: string | null): Place | null {
  if (!key) return null;
  try {
    const r = JSON.parse(readFileSync(holdFilePathOf(authDir, key), "utf8")) as Record<
      string,
      unknown
    >;
    if (typeof r.realm !== "string" || !r.realm || r.karta == null) return null;
    if (typeof r.name !== "string" || !r.name) return null;
    return { realm: r.realm, karta: String(r.karta), name: r.name };
  } catch {
    return null;
  }
}

/** The role word after a compaction: by the seat when it is known, bare otherwise. */
export function roleWord(authDir: string, key: string | null, dir = process.cwd()): string {
  const p = placeOf(authDir, key);
  const devCaps = resolveEffectiveCaps(undefined, dir, authDir);
  if (isNarrowMediatorCaps(devCaps)) {
    const cover = ritualCover(dir, COVER, authDir);
    const capSet = parseCapSet(devCaps);
    return wordsIn(ORACLE_WORDS, cover?.lang).oracleCompact({
      graph: p?.realm || cover?.graph || "",
      holon: cover?.holon,
      role: p?.karta || cover?.role,
      seatName: p?.name,
      hasSecretary: capSet.has("secretary") || capSet.has("collab"),
      hasGraph: capSet.has("graph"),
      hasOracle: capSet.has("oracle"),
    });
  }
  return p ? words(COMPACTION).back(p.karta, p.name, p.realm) : words(COMPACTION).bare();
}
