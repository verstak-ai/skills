// The seat's api for `stop` (graph @nks/nks-dev, nodes #7518, #5085; contract — case №669):
// the key of the seat's own server and the order (or the revoke) under it.
import { ensureAuth } from "../bridge/auth.ts";
import { CFG } from "../bridge/config.ts";
import { errorMessage } from "../bridge/errors.ts";
import { endOperation, operationKey } from "../bridge/operation-key.ts";
import { loadStore } from "../bridge/store.ts";
import { STOP_CLI, type StopCliWords } from "../delivery/index.ts";
import { type Init, ruleOf } from "../shared/api/door.ts";
import { revokeStanding, stopStanding } from "../shared/api/places.ts";
import { words } from "../shared/lang.ts";
import { orderKey, positiveSeq, seatFields } from "../shared/public-address.ts";
import { type PlaceSnapshot } from "../shared/snapshot.ts";

const sw = (): StopCliWords => words(STOP_CLI);
const TIMEOUT_MS = 10_000;

/** One server under two spellings: origin and path, a trailing slash aside. */
export const sameServer = (a: string, b: string): boolean => {
  const at = (u: string): string => {
    const x = new URL(u);
    return `${x.origin}${x.pathname.replace(/\/+$/, "")}`;
  };
  try {
    return at(a) === at(b);
  } catch {
    return false;
  }
};

/**
 * The key of the seat's own server, CFG set to it (a personal token of another server already
 * taken out of it, stop.ts): the personal token, else that server's grant — refreshed the
 * bridge's way when expired; none — the words why, nothing is sent.
 */
export async function keyFor(server: string): Promise<{ token: string } | { why: string }> {
  if (CFG.pat) return { token: CFG.pat };
  if (!loadStore().tokens?.access_token) return { why: sw().noKey(server) };
  try {
    return { token: (await ensureAuth(null, { interactive: false })).access_token };
  } catch (e) {
    return { why: sw().signIn(server, errorMessage(e)) };
  }
}

async function ask(
  door: (init: Init) => Promise<Response>,
  realm: string,
  token: string,
  json: boolean,
): Promise<{ status: number; text: string; rule: string | null; body: unknown }> {
  const res = await door({
    headers: {
      authorization: `Bearer ${token}`,
      "x-nks-realm": realm,
      ...(json ? { "content-type": "application/json" } : {}),
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const rule = res.ok ? null : await ruleOf(res.clone());
  const text = await res.text().catch(() => "");
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    /* an answer without a body is an answer still */
  }
  return { status: res.status, text: text.slice(0, 300), rule, body };
}

/** Whether the api's answer settles the order: 408, 429 and 5xx leave it unknown or not yet judged. */
const settles = (status: number): boolean => status !== 408 && status !== 429 && status < 500;

/** An order nobody finished yet; an api that names no state has just laid it. */
const OPEN = new Set(["", "issued", "accepted"]);

/** The order (or the revoke) and its outcome in words; true — the seat goes. */
export async function stopSeat(p: PlaceSnapshot, id: string, base: string, token: string) {
  const seat = `${p.name} (${p.realm})`;
  try {
    const { realm } = seatFields(id);
    if (p.standing_id !== id || !positiveSeq(p.holder_gen))
      return { ok: false, said: sw().noId(p.name) };
    // The key outlives only a lost answer: that gesture is repeated under it (#15410). Once the api
    // answered, the person's next stop is another gesture and lays another order.
    const gesture = [base, id, p.holder_gen, "person_request"] as const;
    const client_key = operationKey(CFG.authDir, ...gesture);
    const stop = { reason_code: "person_request", client_key, holder_gen: p.holder_gen };
    const order = await ask((i) => stopStanding(base, id, stop, i), realm, token, true).catch(
      (e: Error) => {
        // The api keeps no result under this key any more: no repeat of it will ever name one.
        if (e.message === "stop_result_unconfirmed") endOperation(CFG.authDir, client_key);
        throw e;
      },
    );
    if (settles(order.status)) endOperation(CFG.authDir, client_key);
    if (order.status >= 200 && order.status < 300) {
      const orderId = orderKey(order.body);
      const { state } = (order.body ?? {}) as { state?: unknown };
      const at = typeof state === "string" ? state : "";
      if (at === "stopped") return { ok: true, said: sw().gone(seat) };
      if (!OPEN.has(at)) return { ok: false, said: sw().over(seat, orderId, at) };
      return { ok: true, said: sw().ordered(seat, orderId) };
    }
    if (order.status === 410) return { ok: true, said: sw().gone(seat) };
    if (order.status === 401) return { ok: false, said: sw().signIn(CFG.serverUrl, "401") };
    // No stop route — the seat is revoked instead; a 404 with a rule is the api's word on the seat.
    if (order.status !== 404 || order.rule)
      return { ok: false, said: sw().refused(seat, "stop", order.status, "stop_refused") };
    const revoke = await ask((i) => revokeStanding(base, id, i), realm, token, false);
    if (revoke.status >= 200 && revoke.status < 300) return { ok: true, said: sw().revoked(seat) };
    if (revoke.status === 410) return { ok: true, said: sw().gone(seat) };
    return { ok: false, said: sw().refused(seat, "revoke", revoke.status, "revoke_refused") };
  } catch (e) {
    return { ok: false, said: sw().unreachable(seat, (e as Error).message) };
  }
}
