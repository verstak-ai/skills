// The places area of the api, /places/v1: seats (standings) by their id, and the account's own
// seats (graph @nks/nks-dev, nodes #12838, #12640). The seat's graph rides X-NKS-Realm in the
// caller's headers (#99).
import { type Answer, areaRoot, ask, type Init, type Listed, read, rowOf } from "./door.ts";

const standing = (base: string, id: string): string =>
  `${areaRoot(base, "places")}/standings/${encodeURIComponent(id)}`;

/** A stop order for a seat (#7518): `if_signal_n` lays it only if no newer signal came. */
export interface StopBody {
  reason_code: string;
  client_id: string;
  if_signal_n?: number;
}

/** The order the api laid, or its refusal with the rule. */
export interface StopAnswer {
  id?: unknown;
  errors?: { rule?: unknown }[];
  [k: string]: unknown;
}

/** POST /places/v1/standings/{id}/stop — the stop order. */
export function stopStanding(
  base: string,
  id: string,
  body: StopBody,
  init: Init,
): Promise<Answer<StopAnswer>> {
  return ask(`${standing(base, id)}/stop`, "POST", init, body);
}

/** DELETE /places/v1/standings/{id} — the revoke; the contract declares no body (2xx, 410 gone). */
export function revokeStanding(base: string, id: string, init: Init): Promise<Answer<null>> {
  return read(standing(base, id), "DELETE", init, () => null);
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
  if (typeof x?.id !== "string" || typeof x.status !== "string") return null;
  return { id: x.id, status: x.status, model: typeof x.model === "string" ? x.model : null };
}

/** PATCH /places/v1/standings/{id}. */
export function patchStanding(
  base: string,
  id: string,
  body: StandingPatch,
  init: Init,
): Promise<Answer<StandingView | null>> {
  return read(standing(base, id), "PATCH", init, standingViewOf, body);
}

/** One row of the account's seats. */
export interface MyStanding {
  id?: unknown;
  standing_id?: unknown;
  ended_at?: unknown;
  /** Why the seat ended, as the api names it (order_expired observed on LAB 09.12). */
  ended_cause?: unknown;
}

/** GET /places/v1/me/standings?standing={id} — the account's seat by its id. */
export function myStanding(
  base: string,
  id: string,
  init: Init,
): Promise<Answer<Listed<MyStanding> | null>> {
  const url = `${areaRoot(base, "places")}/me/standings?standing=${encodeURIComponent(id)}`;
  return ask(url, "GET", init);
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
  const row = items.map(rowOf).find((x) => x?.id === id || x?.standing_id === id);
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

/** GET /places/v1/me/standings?status=active&standing={id}&holds=true — by the account's key. */
export function seatHolds(
  base: string,
  id: string,
  init: Init,
): Promise<Answer<SeatHolds | "gone" | null>> {
  const q = new URLSearchParams({ status: "active", standing: id, holds: "true" });
  const url = `${areaRoot(base, "places")}/me/standings?${q}`;
  return read(url, "GET", init, (v) => seatHoldsOf(v, id));
}
