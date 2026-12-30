// The api side of a stop order (graph @nks/nks-dev, nodes #7509, #7510, #7579): the answer,
// with the key of the account that opened the seat (the read — orderread.ts). An answer the
// api has not taken is repeated from the journal (orderjournal.ts) until it is taken.
import { envName, STOP } from "../delivery/index.ts";
import { ruleOf } from "../shared/api/door.ts";
import { ackOrder } from "../shared/api/orders.ts";
import { words } from "../shared/lang.ts";
import { positiveSeq, seatFields } from "../shared/public-address.ts";
import { scoped } from "../shared/scope.ts";
import { CFG } from "./config.ts";
import { notify } from "./doorout.ts";
import { operationKey } from "./operation-key.ts";
import {
  ANSWER_WINDOW_MS,
  EARLIER_BUILD,
  type OrderEntry,
  readOrder,
  unanswered,
  writeOrder,
} from "./orderjournal.ts";
import { standingLog } from "./store.ts";
import { log } from "./streams.ts";
import { bearer } from "./transport.ts";

/** An order as the frame and the read carry it. */
export interface Order {
  holder_gen: number;
  id: string;
  standing_id: string;
  /** the read's order of commit (api: since) */
  seq?: number;
  reason_code?: string;
  by?: string;
  issued_at?: string;
  ack_window_seconds?: number;
  /** the stop frame's addressee — the read of open orders names none (stophold.ts namesMain) */
  to_standing_id?: string;
  to_standing?: string;
}

/** The end of the order's answer window: issued_at + ack_window, each defaulted. */
export function windowEnd(o: Order, at: number): number {
  const issued = Date.parse(o.issued_at ?? "");
  const seconds = o.ack_window_seconds ?? 0;
  const span = seconds > 0 ? seconds * 1000 : ANSWER_WINDOW_MS;
  return (Number.isFinite(issued) ? issued : at) + span;
}

export const TIMEOUT_MS = 5000;
const RETRY_MS = (process.env[envName("ORDER_RETRY_MS")] || "1000,2000,5000,15000,30000,60000")
  .split(",")
  .map(Number)
  .filter((n) => Number.isFinite(n) && n > 0);

export function headers(): Record<string, string> {
  const h: Record<string, string> = { "content-type": "application/json" };
  const token = bearer();
  if (token) h.authorization = `Bearer ${token}`;
  return h;
}

/** What became of one answer: `refused` — the rule of a refusal no repeat would change. */
export type Answered = "taken" | "later" | { refused: string };

/**
 * One answer. taken — the api took it or repeated it as a no-op; refused — it holds the order closed
 * (409: its state wins, 404: not this account's) or refuses this very answer (422): nothing to
 * repeat; otherwise a later try. A 409 of the same request still under way is a later try (#15410).
 * The entry is the caller's: a disk that refused it does not lose its one answer.
 */
export async function sendAck(e: OrderEntry): Promise<Answered> {
  const { base, id, state, reason, standing, holder_gen } = e;
  try {
    if (!positiveSeq(holder_gen)) return { refused: EARLIER_BUILD };
    const { realm, standing_seq } = seatFields(standing);
    const res = await ackOrder(
      base,
      id,
      {
        state,
        standing_seq,
        holder_gen,
        ...(reason ? { reason_code: reason } : {}),
        client_key: operationKey(CFG.authDir, base, id, standing, holder_gen, state),
      },
      { headers: { ...headers(), "x-nks-realm": realm }, signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (res.ok) return (await res.json())?.id === id ? "taken" : "later";
    const rule = await ruleOf(res);
    if (
      res.status === 404 ||
      res.status === 422 ||
      (res.status === 409 && rule !== "request_in_flight")
    ) {
      log(`stop order ${id}: answer ${state} not taken (${res.status}${rule ? ` ${rule}` : ""})`);
      return { refused: rule ?? `http_${res.status}` };
    }
    log(`stop order ${id}: answer ${state} refused (${res.status}) — repeated later`);
  } catch (e) {
    log(
      `stop order ${id}: answer ${state} did not reach the api (${(e as Error).message}) — repeated later`,
    );
  }
  return "later";
}

/** The outcome is on disk; answer it now and keep answering until the api takes it. */
export async function answerOutcome(e: OrderEntry): Promise<void> {
  if (!(await answered(e))) repeatLater();
}

/** Send the outcome and keep in the journal what became of it; false — it is to be sent again. */
async function answered(e: OrderEntry): Promise<boolean> {
  const got = await sendAck(e);
  if (got === "later") return false;
  const { refusal: was, ...known } = readOrder(e.base, e.id) ?? {};
  const kept = known as OrderEntry;
  if (!kept.id || kept.acked) return true;
  if (got === "taken") writeOrder({ ...kept, acked: true });
  else if (was !== got.refused) writeOrder({ ...kept, refusal: got.refused });
  return true;
}

/** Outcomes of an earlier build's orders end undelivered: said once, without their numbers (#8930). */
function sayLost(n: number): void {
  const text = words(STOP).orderOfEarlierBuild(n);
  log(text);
  standingLog(text);
  notify("warning", { kind: "note", text });
}

const P = scoped(() => ({ timer: null as ReturnType<typeof setTimeout> | null, step: 0 }));

/**
 * Every journal outcome the api has not taken, once more — now and on a growing pause; so too
 * while another live process's accepted waits for its outcome (it may end without one).
 */
export function repeatLater(now = false): void {
  if (P.timer) {
    if (!now) return;
    clearTimeout(P.timer);
  }
  const pause = now ? 0 : RETRY_MS[Math.min(P.step, RETRY_MS.length - 1)];
  P.timer = setTimeout(() => {
    P.timer = null;
    void (async () => {
      const { left, watching, lost } = unanswered();
      if (lost) sayLost(lost);
      let open = watching;
      for (const e of left) if (!(await answered(e))) open = true;
      if (!open) return void (P.step = 0);
      P.step++;
      repeatLater();
    })();
  }, pause);
  P.timer.unref?.();
}
