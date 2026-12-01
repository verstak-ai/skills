// Words about lead subagents (leads.ts; graph @nks/nks-dev, node #6625) live in the delivery
// layer; this accessor gives them in the session language.
import { LEAD, type LeadWords } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";

export const W = (): LeadWords => words(LEAD);

/** A correction, not an end word: failed — seats the child's bridge could not revoke; null — unknown. */
export const unrevokedWord = (who: string, failed: string[] | null): string =>
  failed === null
    ? W().unrevokedUnknown(who)
    : W().unrevoked(who, failed.join(", "), String(failed[0]));
