// The local projection's allowlisted rows (graph @nks/nks-dev, node #9957).
import { refusalsOf } from "../shared/api/orchestra.ts";

type Row = Record<string, unknown>;
export function object(v: unknown): Row {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("invalid_object");
  return v as Row;
}
function text(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}
function required(v: unknown): string {
  const s = text(v);
  if (!s) throw new Error("missing_identifier");
  return s;
}
function seq(v: unknown): number {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v <= 0)
    throw new Error("invalid_sequence");
  return v;
}
export function startRow(v: unknown, realm: string): Row {
  const x = object(v);
  const p = x.payload === undefined ? {} : object(x.payload);
  const h = p.holon == null ? {} : object(p.holon);
  const a = x.attrs == null ? {} : object(x.attrs);
  return {
    realm,
    room: required(x.room_id),
    invite: seq(x.entry_id),
    karta: seq(x.karta_seq),
    // When the call was made: who held its author's address then (orchestra-bb-parents.ts).
    ...(text(x.at) ? { at: text(x.at) } : {}),
    // The role's name and the case's opening, for the title of a raised thread (#14523).
    ...(text(x.karta_name) ? { karta_name: text(x.karta_name) } : {}),
    ...(text(x.zachin) ? { zachin: text(x.zachin) } : {}),
    holon: typeof h.seq === "number" ? h.seq : null,
    repository: text(h.repository),
    model: a.model == null ? null : (text(a.model) ?? ""),
    harness: a.harness == null ? null : (text(a.harness) ?? ""),
    // The profile the call asks for this one launch (#14720), judged by orchestra-run-mode.ts.
    ...(a.capabilities == null ? {} : { capabilities: text(a.capabilities) ?? "" }),
    launcher: a.launcher == null ? null : (text(a.launcher) ?? ""),
    author: text(x.author),
    // The author's account id (#11011); the platform's own invite and an older api carry none.
    ...(text(x.author_user_id) ? { author_user_id: text(x.author_user_id) } : {}),
    // The platform's own invite after a seat's end (#10995): it is that call's share.
    ...(text(p.cause) ? { cause: text(p.cause), gone_standing: text(p.gone_standing) } : {}),
    // The last raise refusal of each account on the call (#12929).
    ...(refusalsOf(x.refusals).length ? { refusals: refusalsOf(x.refusals) } : {}),
  };
}
/** An open order of the account in any graph — only what settles a stop of ours. */
export interface OpenOrder {
  order_id: string;
  standing_id: string;
}
export function openOrder(v: unknown): OpenOrder {
  const x = object(v);
  return { order_id: required(x.id), standing_id: required(x.standing_id) };
}
export function stopRow(v: unknown, realms: readonly string[]): Row | null {
  const x = object(v);
  const realm = required(x.realm);
  if (!realms.includes(realm)) return null;
  if (x.state !== "issued" && x.state !== "accepted") throw new Error("invalid_order_state");
  return {
    order_id: required(x.id),
    standing_id: required(x.standing_id),
    realm,
    karta: seq(x.karta_seq),
    standing: text(x.standing),
    repository: text(x.repository),
    state: x.state,
    reason_code: text(x.reason_code),
    answer_by: text(x.answer_by),
  };
}
