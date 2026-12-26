// The delegated session's fence on the personal graph before an oracle call
// (graph @nks/nks-dev: #13173, #13174, #14470).
import { MIND_FENCE, ORACLE_PATTERNS } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { ownMindAddress, resolveMindListedRealm } from "../shared/mindslice.ts";
import { type ActorTier, isMindRealm } from "./mind-fence.ts";
import { burstFullCapCall } from "./ownmind.ts";
import { canonRealm } from "./realms.ts";

// An unresolved short id must never silently become an alias for the owner's graph (#15098).
export async function confirmedDelegateTarget(realm: string) {
  const own = await ownMindAddress((name, args) => burstFullCapCall(name, args));
  const actual = resolveMindListedRealm(
    canonRealm(/^R\d+$/.test(realm) ? realm.toLowerCase() : realm),
  );
  return own && (realm === "mind" || actual === own) ? own : null;
}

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
