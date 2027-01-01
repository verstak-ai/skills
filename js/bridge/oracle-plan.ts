// Local planning of an oracle call (graph @nks/nks-dev, nodes #15812, #15814): before the one send,
// a long call to a confirmed project graph may get a split made by a harness of the person's own.
// Every gate must be open; any «no», any failure — null, and the call goes as it always did. The
// bridge carries no model client for it (#14980) and never sends the call twice over a plan (#13556).
import { requestTimeoutMs } from "./capabilities.ts";
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";
import { isMindRealmSync, realmKind, withShortKnown } from "./mind-realm.ts";
import { type OracleTrigger } from "./oracle-context.ts";
import { withOracleCancellation } from "./oracle-engine-cancel.ts";
import { type PlanRoute, routePrint } from "./oracle-plan-adapter.ts";
import { callingHarness, PLAN_ADAPTERS } from "./oracle-plan-adapters.ts";
import {
  consentsTo,
  notePlan,
  PLAN_HARNESSES,
  planAsked,
  type PlanConsent,
  planConsent,
  planPaid,
  type PlanRun,
  planSeen,
} from "./oracle-plan-consent.ts";
import { planFits, type PlanHint, planHintOf, planLines, type Triple } from "./oracle-plan-hint.ts";
import { planPrompt } from "./oracle-plan-prompt.ts";
import { BUSY, inPlanSlot, type PlanShell } from "./oracle-plan-run.ts";
import { planSupport } from "./oracle-plan-support.ts";
import { canonRealm, shortRealm } from "./realms.ts";
import { log } from "./streams.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

/** Below this the material and purpose together are a short reading: planning costs more than it gives. */
const LONG_CALL = 400;
const SHARE = 0.4;
const MAX_MS = 6_000;
/** A harness that does not say in this time how it is connected is passed over for the next one. */
const PROBE_MS = 1_000;

/** The harness, model and connection the text goes to. */
interface Chosen {
  run: PlanRun;
  route: PlanRoute;
}
interface Planned {
  hint: PlanHint | null;
  graph: string | null;
  chosen: Chosen | null;
  why: string;
  /** What making it took, ms: a resend of the call owes it again (#15812). */
  spent: number;
}
// A call the transport sends again (a session lost, #13556) carries the plan it already has.
const planned = new WeakMap<JsonRpcMessage, Planned>();

/** The graph's address when the account's list names it and it is no personal memory. */
async function projectGraph(realm: string): Promise<string | null> {
  if (isMindRealmSync(realm) || (await realmKind(realm)) !== "project") return null;
  const canon = canonRealm(await withShortKnown(realm));
  return canon.startsWith("@") && shortRealm(canon) && !isMindRealmSync(canon) ? canon : null;
}

const consentTo = (authDir: string, graph: string): PlanConsent | null =>
  planConsent(authDir, CFG.serverUrl, graph);
/** Both words as they stand now. */
const stands = (authDir: string, graph: string, { run, route }: Chosen): boolean =>
  consentsTo(consentTo(authDir, graph), run) && planPaid(authDir, run.harness, route);

const within = <T>(work: Promise<T>, ms: number, signal: AbortSignal): Promise<T | null> =>
  new Promise((resolve) => {
    const none = (): void => resolve(null);
    const timer = setTimeout(none, ms);
    signal.addEventListener("abort", none, { once: true });
    void work.then(resolve, none).finally(() => clearTimeout(timer));
  });

/** The runs the person allowed, the calling session's own harness first. */
function ordered(runs: PlanRun[]): PlanRun[] {
  const own = callingHarness(harnessName());
  const place = (r: PlanRun): number =>
    r.harness === own ? -1 : PLAN_HARNESSES.indexOf(r.harness);
  return [...runs].sort((a, b) => place(a) - place(b));
}

/** The connection as it is now; a changed one loses the person's word at once. */
async function routeOf(
  authDir: string,
  { harness, model }: PlanRun,
  shell: PlanShell,
): Promise<PlanRoute | string | null> {
  const { provider, route } = PLAN_ADAPTERS[harness];
  const name = provider(model);
  const seen = name === null ? null : await route(name, shell.within(PROBE_MS));
  if (seen && typeof seen !== "string") planSeen(authDir, harness, seen);
  return seen;
}

async function plan(
  msg: JsonRpcMessage,
  authDir: string,
  realm: string,
  t: Triple,
  prompt: string,
): Promise<Omit<Planned, "spent">> {
  const end = Date.now() + Math.min(MAX_MS, SHARE * requestTimeoutMs(msg));
  return withOracleCancellation(msg.id, async (signal) => {
    const graph = await within(projectGraph(realm), end - Date.now(), signal);
    const consent = graph && consentTo(authDir, graph);
    if (!graph || !consent) return { hint: null, graph: null, chosen: null, why: "no consent" };
    let chosen: Chosen | null = null;
    const passed: string[] = [];
    // The choice is made before the run, and the run is one: its share holds no second (#15812).
    const text = await inPlanSlot(
      {
        ms: end - Date.now(),
        signal,
        allowed: () => (chosen ? stands(authDir, graph, chosen) : !!consentTo(authDir, graph)),
      },
      async (shell) => {
        for (const run of ordered(consent.runs)) {
          const route = await routeOf(authDir, run, shell);
          if (route === null || typeof route === "string") {
            passed.push(`${run.harness}: ${route ?? "not available"}`);
            continue;
          }
          if (stands(authDir, graph, { run, route })) {
            chosen = { run, route };
            break;
          }
          passed.push(`${run.harness}: subscription not confirmed`);
        }
        if (!chosen || shell.signal.aborted) return null;
        const { run, route } = chosen as Chosen;
        const said = await PLAN_ADAPTERS[run.harness].ask(run.model, prompt, shell);
        // The connection may have changed under the run; its text is then not taken (#15838).
        const now = said === null ? null : await routeOf(authDir, run, shell);
        const same = now && typeof now !== "string" && routePrint(now) === routePrint(route);
        return same ? said : null;
      },
    );
    const hint = typeof text === "string" ? planHintOf(text, t) : null;
    const used = chosen as Chosen | null;
    const why = hint
      ? "made"
      : text === BUSY
        ? "another launch holds the machine's slot"
        : used
          ? `${used.run.harness}: ${text === null ? "no answer in time or a failure" : "unfit answer"}`
          : passed.join("; ") || "cut before a harness was chosen";
    return { hint, graph, chosen, why };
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
  if (!lines || !planAsked(authDir)) return plain;
  if (!made) {
    const start = Date.now();
    const got = await plan(msg, authDir, sent.realm, sent, planPrompt(lines)).catch(() => null);
    made = {
      ...(got ?? { hint: null, graph: null, chosen: null, why: "cancelled" }),
      spent: Date.now() - start,
    };
    planned.set(msg, made);
    if (made.graph) {
      const harness = made.hint && made.chosen ? made.chosen.run.harness : null;
      notePlan(authDir, { realm: made.graph, harness, why: made.why, ms: made.spent });
      log(`oracle plan: ${made.why} in ${made.spent} ms`);
    }
  }
  const { hint, graph, chosen, spent } = made;
  // Asked again after the wait: the session and the person's words may have changed under it.
  const limits = planSupport(state.sessionId);
  const fits = hint && graph && chosen && limits && planFits(hint, limits);
  return { hint: fits && stands(authDir, graph, chosen) ? hint : null, spent };
}
