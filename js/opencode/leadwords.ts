// Words about lead subagents (leads.ts; graph @nks/nks-dev, node #6625) live in the delivery
// layer; this accessor gives them in the session language.
import { LEAD, type LeadWords } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import type { LeftSeat } from "../shared/seat.ts";

export const W = (): LeadWords => words(LEAD);

/**
 * The revoke's arguments for the first seat left (#11232): its graph, role and id — a satellite's
 * name repeats in one session, so a revoke by name is refused; an older bridge names no seats.
 */
const revokeArgs = (first: string, seats: LeftSeat[] | undefined): string => {
  const s = seats?.find((k) => k.name === first) ?? seats?.[0];
  if (!s) return `standing="${first}"`;
  const target = s.id ? `channel="${s.id}"` : `standing="${s.name}"`;
  return `realm="${s.realm}", karta="${s.karta}", ${target}`;
};

/** A correction, not an end word: failed — seats the child's bridge could not revoke; null — unknown. */
export const unrevokedWord = (who: string, failed: string[] | null, seats?: LeftSeat[]): string =>
  failed === null
    ? W().unrevokedUnknown(who)
    : W().unrevoked(who, failed.join(", "), revokeArgs(String(failed[0]), seats));
