// The places area of the api, /places/v1: seats (standings) by their id, and the account's own
// seats (graph @nks/nks-dev, nodes #12838, #12640). The seat's graph rides X-NKS-Realm in the
// caller's headers (#99).
import { orderKey, positiveSeq, seatFields, seatKey } from "../public-address.ts";
import { type Answer, areaRoot, ask, type Init, type Listed, read, rowOf } from "./door.ts";

const standing = (base: string, id: string): string =>
  `${areaRoot(base, "places")}/standings/s${seatFields(id).standing_seq}`;
function scope(id: string, init: Init): Init {
  const { realm } = seatFields(id);
  const headers = new Headers(init.headers);
  if (headers.has("x-nks-realm") && headers.get("x-nks-realm") !== realm)
    throw new Error("standing_realm_mismatch");
  headers.set("x-nks-realm", realm);
  return { ...init, headers };
}

/** A stop order for a seat (#7518): `if_signal_n` lays it only if no newer signal came. */
export interface StopBody {
  reason_code: string;
  client_key: string;
  holder_gen: number;
  if_signal_n?: number;
}

/** The order the api laid, or its refusal with the rule. */
export interface StopAnswer {
  id?: unknown;
  errors?: { rule?: unknown }[];
  [k: string]: unknown;
}

/** What a 410 says of the seat itself; any other 410 is the lost result of a repeat (#15410). */
const SEAT_OVER = new Set<unknown>(["standing_already_ended", "standing_gone", "standing_ended"]);

/** POST /places/v1/standings/{id}/stop — the stop order. An answer naming no order (`id` absent)
 * is still the order laid: it is found by its seat. */
export async function stopStanding(
  base: string,
  id: string,
  body: StopBody,
  init: Init,
): Promise<Answer<StopAnswer>> {
  if (!positiveSeq(body.holder_gen)) throw new Error("holder_generation_required");
  const res = await ask<StopAnswer>(`${standing(base, id)}/stop`, "POST", scope(id, init), body);
  if (res.status === 410 || res.status === 409) {
    const problem = (await res
      .clone()
      .json()
      .catch(() => null)) as StopAnswer | null;
    const rule = problem?.errors?.[0]?.rule ?? problem?.code;
    if (res.status === 410 && !SEAT_OVER.has(rule)) throw new Error("stop_result_unconfirmed");
    if (res.status === 409 && (rule === "request_in_flight" || res.headers.has("retry-after")))
      throw new Error("request_in_flight");
  }
  if (res.ok) {
    const row = rowOf(await res.clone().json());
    if (
      !row ||
      seatKey(row) !== id ||
      (row.order_seq !== undefined && !orderKey(row)) ||
      row.holder_gen !== body.holder_gen ||
      row.kind !== "stop"
    )
      throw new Error("stop_receipt_mismatch");
    res.json = async () => ({ ...row, id: orderKey(row) || undefined });
  }
  return res;
}

/** DELETE /places/v1/standings/{id} — the revoke; the contract declares no body (2xx, 410 gone). */
export function revokeStanding(base: string, id: string, init: Init): Promise<Answer<null>> {
  return read(standing(base, id), "DELETE", scope(id, init), () => null);
}

/** The seat's fields a PATCH sets: the model, null clears it (api 0.123.0, #5083). */
export interface StandingPatch {
  model: string | null;
}

/** The seat as it now stands (the contract's StandingView), the fields the bridge reads. */
export interface StandingView {
  id: string;
  status: string;
  model: string | null;
}

/** The PATCH answer: id and status strings, the model a string or none; else null. */
export function standingViewOf(v: unknown): StandingView | null {
  const x = rowOf(v);
  if (!x || !seatKey(x) || typeof x.status !== "string") return null;
  return { id: seatKey(x), status: x.status, model: typeof x.model === "string" ? x.model : null };
}

/** PATCH /places/v1/standings/{id}. */
export function patchStanding(
  base: string,
  id: string,
  body: StandingPatch,
  init: Init,
): Promise<Answer<StandingView | null>> {
  return read(
    standing(base, id),
    "PATCH",
    scope(id, init),
    (v) => (seatKey(v) === id ? standingViewOf(v) : null),
    body,
  );
}

/** GET /places/v1/me/standings?status=active&standing=sN&realm=rN — the account's live seat by its
 * id: the query names the graph itself, the header alone is refused 422 (#15404). Seats that are
 * over this door does not give (#15943): their end is read by seatEnd. */
export function myStanding(
  base: string,
  id: string,
  init: Init,
): Promise<Answer<Listed<unknown> | null>> {
  const { realm, standing_seq } = seatFields(id);
  const q = `status=active&standing=s${standing_seq}&realm=${realm}`;
  return ask(`${areaRoot(base, "places")}/me/standings?${q}`, "GET", scope(id, init));
}

/** The end of a seat: when, and the cause as the api names it (order_expired observed on LAB 09.12). */
export interface SeatEnd {
  at: string;
  cause: string | null;
}

/** GET /places/v1/channels/sN — one known seat, over or not; only its end is read, the rest of a
 * row that is over may go (№7424[174]). null — it stands, or the answer is not of this seat. */
export function seatEnd(base: string, id: string, init: Init): Promise<Answer<SeatEnd | null>> {
  const url = `${areaRoot(base, "places")}/channels/s${seatFields(id).standing_seq}`;
  return read(url, "GET", scope(id, init), (v) => {
    const x = rowOf(v);
    if (seatKey(x) !== id || typeof x?.ended_at !== "string") return null;
    if (!Number.isFinite(Date.parse(x.ended_at))) return null;
    return { at: x.ended_at, cause: typeof x.ended_cause === "string" ? x.ended_cause : null };
  });
}

/** What a seat holds, as the platform counts it: cases it sits in, its open lines, questions to it
 * or its role. */
export interface SeatHolds {
  cases: number;
  lines: number;
  asked: number;
}

/** The one active seat's holdings; "gone" — no such active seat; null — not in this form. */
export function seatHoldsOf(v: unknown, id: string): SeatHolds | "gone" | null {
  const items = rowOf(v)?.items;
  if (!Array.isArray(items)) return null;
  const row = items.map(rowOf).find((x) => seatKey(x) === id);
  if (!row) return items.length ? null : "gone";
  const h = rowOf(row.holds) ?? row;
  if (
    typeof h.cases !== "number" ||
    !Number.isInteger(h.cases) ||
    h.cases < 0 ||
    !Array.isArray(h.open_lines) ||
    !Array.isArray(h.asked_of)
  )
    return null;
  return { cases: h.cases, lines: h.open_lines.length, asked: h.asked_of.length };
}

/** GET /places/v1/me/standings?status=active&standing=sN&realm=rN&holds=true — by the account's key. */
export function seatHolds(
  base: string,
  id: string,
  init: Init,
): Promise<Answer<SeatHolds | "gone" | null>> {
  const q = new URLSearchParams({
    status: "active",
    standing: `s${seatFields(id).standing_seq}`,
    realm: seatFields(id).realm,
    holds: "true",
  });
  const url = `${areaRoot(base, "places")}/me/standings?${q}`;
  return read(url, "GET", scope(id, init), (v) => seatHoldsOf(v, id));
}
