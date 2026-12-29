// The harness's part of a stop order (graph @nks/nks-dev, nodes #7510, #7519): stopped means
// the agent is stopped, not that the word went out. A client that declared the halts
// capability in initialize (the OpenCode plugin: its interrupt of the session's turn is
// asynchronous and may be refused) answers method("halted") {order, ok, code?} once its stop
// is executed; the order's outcome waits for that answer. A client without it (the watchdog of
// Claude Code and Codex, pi) has no answer to give: there the stop is executed when the bridge
// gave the stop word to every door and to the harness and let the seat go (stophold.ts).
import { envName, HALTS_CAPABILITY, method } from "../delivery/index.ts";
import { scoped } from "../shared/scope.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

/** How long an order waits for the harness's answer; past it the outcome is unknown. */
export const HALT_WAIT_MS = Number(process.env[envName("ORDER_HALT_MS")]) || 20_000;
/** The harness did not answer within the wait. */
export const SILENT = "harness_silent";
const CODE = /^[a-z][a-z0-9_]{0,63}$/;

/**
 * Orders of this session waiting for its harness's answer: null — executed, a code — refused with
 * it. By session: another session of the daemon may stop by an order of the same number of another
 * server, and its harness answers for itself alone.
 */
const W = scoped(() => ({ waiting: new Map<string, (code: string | null) => void>() }));

/** Per-session hook-based halt state (Antigravity PreInvocation + Stop hook, #11537). */
const hookHalt = scoped(() => ({
  active: false,
  stopped: null as {
    order?: string;
    standingId?: string;
    holderGen?: string;
    holderSeq?: number;
    text: string;
    delivered: boolean;
  } | null,
}));

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {};

/** Mark that this session has a live stop-confirming hook attached; true on first activation. */
export function markHookHalts(): boolean {
  if (hookHalt.active) return false;
  hookHalt.active = true;
  return true;
}

/** Record an agent stop (tagged with seat standingId + holderGen + seq) for PreInvocation. */
export function noteHookStop(
  text: string,
  standingId?: string,
  holderGen?: string,
  holderSeq?: number,
  order?: string,
): void {
  hookHalt.stopped = {
    text,
    delivered: false,
    ...(standingId ? { standingId } : {}),
    ...(holderGen ? { holderGen } : {}),
    ...(holderSeq ? { holderSeq } : {}),
    ...(order ? { order } : {}),
  };
}

/** The stopped holder's (id, gen, seq) while this session remains stopped without a fresh seat. */
export const hookStoppedRef = (): { id: string; gen: string; seq: number } | null => {
  const s = hookHalt.stopped;
  return s && !state.standing && s.standingId && s.holderGen
    ? { id: s.standingId, gen: s.holderGen, seq: s.holderSeq ?? 0 }
    : null;
};

/**
 * Return the stop message to a PreInvocation hook so it can emit terminationBehavior="terminate".
 * Does NOT confirm awaitHalt yet: confirmation waits for the harness's Stop(TERMINAL_CUSTOM_HOOK)
 * so a lost reply or fail-open timeout never reports a false halt_confirmed.
 */
export function takeHookStop(): { order?: string; text: string } | null {
  if (!hookHalt.stopped) return null;
  if (state.standing) {
    hookHalt.stopped = null;
    return null;
  }
  if (hookHalt.stopped.delivered) return null;
  hookHalt.stopped.delivered = true;
  const { order, text } = hookHalt.stopped;
  return { text, ...(order ? { order } : {}) };
}

/** Confirm an awaiting stop order once the harness reports Stop with TERMINAL_CUSTOM_HOOK. */
export function confirmHookStop(terminationReason?: string): boolean {
  if (terminationReason !== "TERMINAL_CUSTOM_HOOK") return false;
  const stop = hookHalt.stopped;
  if (!stop?.delivered || !stop.order) return false;
  const done = W.waiting.get(stop.order);
  if (!done) return false;
  done(null);
  return true;
}

/** The session's harness confirms its stop (declared in initialize or via a bound hook). */
export const confirmsHalts = (): boolean =>
  HALTS_CAPABILITY in obj(obj(obj(state.initParams).capabilities).experimental) || hookHalt.active;

/**
 * The harness's answer for this order, or SILENT after `ms`. Hung in the same tick the stop is
 * given: the answer comes back over the harness's pipe, never earlier.
 */
export function awaitHalt(order: string, ms = HALT_WAIT_MS): Promise<string | null> {
  const { waiting } = W;
  return new Promise((resolve) => {
    const t = setTimeout(() => done(SILENT), ms);
    t.unref?.();
    const done = (code: string | null): void => {
      clearTimeout(t);
      if (waiting.get(order) === done) waiting.delete(order);
      resolve(code);
    };
    waiting.set(order, done);
  });
}

/** `method("halted") {order, ok, code?}` — the harness's stop of an order, executed or refused. */
export function localHalted(msg: JsonRpcMessage): Promise<JsonRpcMessage> | null {
  if (msg?.method !== method("halted")) return null;
  const p = obj(msg.params);
  const order = typeof p.order === "string" ? p.order : "";
  const code = typeof p.code === "string" && CODE.test(p.code) ? p.code : "harness_refused";
  const done = W.waiting.get(order);
  done?.(p.ok === true ? null : code);
  return Promise.resolve({ jsonrpc: "2.0", id: msg.id, result: { taken: !!done } });
}
