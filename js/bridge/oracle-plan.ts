// Local planning of an oracle call (graph @nks/nks-dev, nodes #15812, #15814): before the one send,
// a long call to a confirmed project graph may get a split made by the person's own harness. Every
// gate must be open; any «no», any failure — null, and the call goes as it always did. The bridge
// carries no model client for it (#14980) and never sends the call twice over a plan (#13556).
import { requestTimeoutMs } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { isMindRealmSync, realmKind, withShortKnown } from "./mind-realm.ts";
import { type OracleTrigger } from "./oracle-context.ts";
import { withOracleCancellation } from "./oracle-engine-cancel.ts";
import { claudeArgv, claudeText, planRecord } from "./oracle-plan-claude.ts";
import {
  PLAN_HARNESSES,
  planAttested,
  type PlanConsent,
  planConsent,
} from "./oracle-plan-consent.ts";
import {
  planFits,
  type PlanHint,
  planHintOf,
  planLines,
  type Triple,
  type TripleLines,
} from "./oracle-plan-hint.ts";
import { runPlanner } from "./oracle-plan-run.ts";
import { planSupport } from "./oracle-plan-support.ts";
import { canonRealm, shortRealm } from "./realms.ts";
import { log } from "./streams.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

/** Below this the material and purpose together are a short reading: planning costs more than it gives. */
const LONG_CALL = 400;
const SHARE = 0.4;
const MAX_MS = 15_000;

interface Planned {
  hint: PlanHint | null;
  authDir: string;
  consent: PlanConsent | null;
  /** What making it took, ms: a resend of the call owes it again (#15812). */
  spent?: number;
}
// A call the transport sends again (a session lost, #13556) carries the plan it already has.
const planned = new WeakMap<JsonRpcMessage, Planned>();

/** The graph's address when the account's list names it and it is no personal memory. */
async function projectGraph(realm: string): Promise<string | null> {
  if (isMindRealmSync(realm) || (await realmKind(realm)) !== "project") return null;
  const canon = canonRealm(await withShortKnown(realm));
  return canon.startsWith("@") && shortRealm(canon) && !isMindRealmSync(canon) ? canon : null;
}

/** The consent as it stands now, and the harness's attestation with it. */
function granted(authDir: string, graph: string): PlanConsent | null {
  const consent = planConsent(authDir, CFG.serverUrl, graph);
  return consent && planAttested(authDir, consent.harness) ? consent : null;
}

const within = <T>(work: Promise<T>, ms: number, signal: AbortSignal): Promise<T | null> =>
  new Promise((resolve) => {
    const none = (): void => resolve(null);
    const timer = setTimeout(none, ms);
    signal.addEventListener("abort", none, { once: true });
    void work.then(resolve, none).finally(() => clearTimeout(timer));
  });

async function plan(
  msg: JsonRpcMessage,
  authDir: string,
  realm: string,
  t: Triple,
  lines: TripleLines,
): Promise<Planned> {
  const none: Planned = { hint: null, authDir, consent: null };
  const end = Date.now() + Math.min(MAX_MS, SHARE * requestTimeoutMs(msg));
  return withOracleCancellation(msg.id, async (signal) => {
    const graph = await within(projectGraph(realm), end - Date.now(), signal);
    const consent = graph && granted(authDir, graph);
    if (!consent) return none;
    const started = Date.now();
    const out = await runPlanner({
      file: consent.harness,
      argv: claudeArgv(consent.model),
      input: planRecord(lines),
      ms: end - Date.now(),
      signal,
      allowed: () => granted(authDir, consent.realm)?.model === consent.model,
    });
    const text = out === null ? null : claudeText(out);
    const hint = text === null ? null : planHintOf(text, t);
    log(`oracle plan: ${hint ? "made" : "none"} in ${Date.now() - started} ms`);
    return { hint, authDir, consent };
  });
}

/** The hint for the call as it leaves (null — the plain call) and the time its making took. */
export async function planHintFor(
  msg: JsonRpcMessage,
  trigger: OracleTrigger,
  authDir: string,
  sent: Triple & { realm: string },
): Promise<{ hint: PlanHint | null; spent: number }> {
  // A new session can reject the hint, but cannot refund the time already spent.
  let made = planned.get(msg);
  const plain = { hint: null, spent: made?.spent ?? 0 };
  if (trigger !== "tool" || sent.what.length + sent.why.length < LONG_CALL) return plain;
  if (!planSupport(state.sessionId)) return plain;
  const lines = planLines(sent);
  if (!lines) return plain;
  if (!PLAN_HARNESSES.some((h) => planAttested(authDir, h))) return plain;
  if (!made) {
    const start = Date.now();
    made = await plan(msg, authDir, sent.realm, sent, lines).catch(() => ({
      hint: null,
      authDir,
      consent: null,
    }));
    made.spent = Date.now() - start;
    planned.set(msg, made);
  }
  const { hint, consent, spent = 0 } = made;
  // Asked again after the wait: the session and the consent may both have changed under it.
  const limits = planSupport(state.sessionId);
  if (!hint || !consent || !limits || !planFits(hint, limits)) return { hint: null, spent };
  const kept = granted(authDir, consent.realm)?.model === consent.model ? hint : null;
  return { hint: kept, spent };
}
