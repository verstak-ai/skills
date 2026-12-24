// The delegated session's fence on the personal graph before an oracle call
// (graph @nks/nks-dev: #13173, #13174, #14470).
import { MIND_FENCE, ORACLE_PATTERNS } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { type ActorTier, isMindRealm } from "./mind-fence.ts";

/** Whether a delegate's call aims at the personal graph, and the refusal if it asks for a write. */
export async function preflightDelegatedOracleMind(
  tier: ActorTier,
  realm: string,
  trigger: string | undefined,
  inquiry: string,
): Promise<{ mindTarget: boolean; refusal: string | null }> {
  if (tier === "root" || !(await isMindRealm(realm))) return { mindTarget: false, refusal: null };
  const wantsWrite = Boolean(
    (trigger && trigger !== "tool") ||
    ORACLE_PATTERNS.mindWriteImperative.test(inquiry) ||
    ORACLE_PATTERNS.record.test(inquiry),
  );
  return {
    mindTarget: true,
    refusal: wantsWrite ? words(MIND_FENCE).refuseOracleWrite(tier) : null,
  };
}
