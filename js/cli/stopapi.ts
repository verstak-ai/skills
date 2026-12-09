// The seat's api for `stop` (graph @nks/nks-dev, nodes #7518, #5085; contract — case №669):
// the key of the seat's own server and the order (or the revoke) under it.
import { randomUUID } from "node:crypto";

import { ensureAuth } from "../bridge/auth.ts";
import { CFG } from "../bridge/config.ts";
import { errorMessage } from "../bridge/errors.ts";
import { canonIn, realmIndexOf } from "../bridge/realmindex.ts";
import { apiRealm, OWN_REALM } from "../bridge/realms.ts";
import { loadStore } from "../bridge/store.ts";
import { STOP_CLI, type StopCliWords } from "../delivery/index.ts";
import { type Init } from "../shared/api/door.ts";
import { listRealms } from "../shared/api/graph.ts";
import { revokeStanding, stopStanding } from "../shared/api/places.ts";
import { words } from "../shared/lang.ts";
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
): Promise<{ status: number; text: string }> {
  const res = await door({
    headers: {
      authorization: `Bearer ${token}`,
      "x-nks-realm": realm,
      ...(json ? { "content-type": "application/json" } : {}),
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return { status: res.status, text: (await res.text().catch(() => "")).slice(0, 300) };
}

/**
 * The seat's graph as the api reads it (case №1571 [82]–[89]): no rN, and a bare slug reaches
 * only the caller's own graph — so both go as @owner/slug from the api's graph list; one the
 * list does not resolve, or a list that does not answer, leaves rN as its number; such a slug —
 * null: the api would read it as the caller's own graph, so nothing is sent.
 */
async function realmForApi(base: string, token: string, realm: string): Promise<string | null> {
  const t = realm.trim();
  if (!t || t.startsWith("@") || t === OWN_REALM) return t;
  try {
    const res = await listRealms(
      base,
      { limit: 200 },
      { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    const body = res.ok ? await res.json() : null;
    const listed = Array.isArray(body) ? body : body?.items;
    const canon = Array.isArray(listed) ? canonIn(realmIndexOf(listed), t) : null;
    if (canon) return canon;
  } catch {
    /* the list did not answer: the number below */
  }
  return /^r\d+$/i.test(t) ? apiRealm(t) : null;
}

/** The order (or the revoke) and its outcome in words; true — the seat goes. */
export async function stopSeat(p: PlaceSnapshot, id: string, base: string, token: string) {
  const seat = `${p.name} (${p.realm})`;
  try {
    const realm = await realmForApi(base, token, p.realm);
    if (realm === null) return { ok: false, said: sw().unnamedGraph(seat, p.realm) };
    const stop = { reason_code: "person_request", client_id: `stop-${randomUUID()}` };
    const order = await ask((i) => stopStanding(base, id, stop, i), realm, token, true);
    if (order.status >= 200 && order.status < 300) {
      let orderId = "";
      try {
        const o = JSON.parse(order.text) as { id?: unknown };
        if (typeof o.id === "string") orderId = o.id;
      } catch {
        /* an answer without a body still issued the order */
      }
      return { ok: true, said: sw().ordered(seat, orderId) };
    }
    if (order.status === 410) return { ok: true, said: sw().gone(seat) };
    if (order.status === 401)
      return { ok: false, said: sw().signIn(CFG.serverUrl, `401 ${order.text}`) };
    if (order.status !== 404)
      return { ok: false, said: sw().refused(seat, "stop", order.status, order.text) };
    const revoke = await ask((i) => revokeStanding(base, id, i), realm, token, false);
    if (revoke.status >= 200 && revoke.status < 300) return { ok: true, said: sw().revoked(seat) };
    if (revoke.status === 410) return { ok: true, said: sw().gone(seat) };
    return { ok: false, said: sw().refused(seat, "revoke", revoke.status, revoke.text) };
  } catch (e) {
    return { ok: false, said: sw().unreachable(seat, (e as Error).message) };
  }
}
