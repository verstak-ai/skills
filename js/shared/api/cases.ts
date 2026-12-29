// The cases area of the api, /cases/v1: a case's own status and its journal (graph
// @nks/nks-dev, nodes #12838, #12640). The page form is the api holder's (#48 in the graph's
// case). The orchestrator's queues of a graph are doors of this area too — orchestra.ts.
import { positiveSeq, publicRealm, seatKey } from "../public-address.ts";
import { type Answer, areaRoot, ask, type Init, read, rowOf } from "./door.ts";

const room = (base: string, id: string): string =>
  `${areaRoot(base, "cases")}/rooms/${encodeURIComponent(id)}`;

/** A history read: both of the holder's read parameters always present, advance=false. */
export interface HistoryQuery {
  since: number;
  limit: number;
}

/** One journal page: items and the cursor of the last covered entry. */
export interface HistoryPage {
  realm?: unknown;
  room_seq?: unknown;
  items?: unknown;
  cursor?: unknown;
  numbering?: unknown;
}

/** A refusal's rule rides the body. */
export interface Refusal {
  errors?: { rule?: unknown }[];
}

/** GET /cases/v1/rooms/{id}/history?since=N&limit=L&advance=false — the cursor does not move. */
export function caseHistory(
  base: string,
  id: string,
  q: HistoryQuery,
  init: Init,
): Promise<Answer<HistoryPage & Refusal>> {
  return ask(
    `${room(base, id)}/history?since=${q.since}&limit=${q.limit}&advance=false`,
    "GET",
    init,
  );
}

/** The call to take: the case and the invite's number in it. */
export interface TakeBody {
  room: number;
  invite: number;
}

/** A take's answer: 201 {room, entry_id}; a refusal's code rides the body. */
export type TakeAnswer = {
  realm?: unknown;
  room?: unknown;
  entry_id?: unknown;
  code?: unknown;
} & Refusal;

/**
 * POST /cases/v1/realms/{realm}/invites/take — the machine's account takes the call before the
 * launch (#12742); a repeat by the same account is 201 again.
 */
export function takeInvite(
  base: string,
  realm: string,
  body: TakeBody,
  init: Init,
): Promise<Answer<TakeAnswer>> {
  return ask(
    `${areaRoot(base, "cases")}/realms/${encodeURIComponent(realm)}/invites/take`,
    "POST",
    init,
    body,
  );
}

/** The call refused: the case, the invite's number, the orchestrator's own code. */
export interface RefuseBody extends TakeBody {
  reason: string;
}

/**
 * POST /cases/v1/realms/{realm}/invites/refuse — the machine's account names its raise refusal
 * in the call's case (#12929): 201 a new entry, 200 the same code by the same account again.
 */
export function refuseInvite(
  base: string,
  realm: string,
  body: RefuseBody,
  init: Init,
): Promise<Answer<TakeAnswer>> {
  return ask(
    `${areaRoot(base, "cases")}/realms/${encodeURIComponent(realm)}/invites/refuse`,
    "POST",
    init,
    body,
  );
}

/** A case's lifecycle as the contract's RoomView words it. */
export type CaseLifecycle = "open" | "closing" | "closed" | "abandoned";

/** The case as the bridge reads it: its lifecycle. */
export interface CaseView {
  status: CaseLifecycle;
}

const LIFECYCLE: readonly string[] = ["open", "closing", "closed", "abandoned"];

/** The case's answer: its status one of the four; any other form — null. */
export function caseViewOf(v: unknown): CaseView | null {
  const status = rowOf(v)?.status;
  return typeof status === "string" && LIFECYCLE.includes(status)
    ? { status: status as CaseLifecycle }
    : null;
}

/** GET /cases/v1/rooms/{id} — the case with its status. */
export function caseOf(base: string, id: string, init: Init): Promise<Answer<CaseView | null>> {
  const realm = new Headers(init.headers).get("x-nks-realm");
  if (!publicRealm(realm) || !positiveSeq(Number(id)) || String(Number(id)) !== id)
    throw new Error("invalid_case_address");
  return read(room(base, id), "GET", init, (v) => {
    const row = rowOf(v);
    return row?.realm === realm && row.seq === Number(id) ? caseViewOf(row) : null;
  });
}

/** An open case under a parent, as the bridge reads it. */
export interface ChildCase {
  realm: string;
  id: string;
  opened_by_standing_id: string | null;
  /** Moves with every entry; not the case's own numbering. */
  last_entry_id: number;
}

/** The list under a parent; a server that does not know the filter names no `parent` and would
 * give the whole graph's cases — null. A row out of form refuses the list. */
export function childCasesOf(v: unknown): ChildCase[] | null {
  const page = rowOf(v);
  if (!page?.parent || !Array.isArray(page.items)) return null;
  return page.items.map((x) => {
    const c = rowOf(x);
    if (!c || !publicRealm(c.realm) || !positiveSeq(c.seq)) throw new Error("child_case_invalid");
    const by = seatKey(c.opened_by_standing);
    return {
      realm: c.realm,
      id: String(c.seq),
      opened_by_standing_id: by || null,
      last_entry_id: positiveSeq(c.last_entry_id) ? c.last_entry_id : 0,
    };
  });
}

/** GET /cases/v1/rooms?parent={id}&status=open — the open cases under this one; no seat needed. */
export function openChildren(
  base: string,
  parent: string,
  init: Init,
): Promise<Answer<ChildCase[] | null>> {
  const q = new URLSearchParams({ parent, status: "open", limit: "200" });
  return read(`${areaRoot(base, "cases")}/rooms?${q}`, "GET", init, (v) => {
    const page = rowOf(v);
    if (page && page.parent == null) return null; // the filter is unknown there (childCasesOf)
    const p = rowOf(page?.parent);
    if (!p || p.realm !== new Headers(init.headers).get("x-nks-realm") || p.seq !== Number(parent))
      throw new Error("child_parent_mismatch");
    return childCasesOf(v);
  });
}

/** A seated standing's idempotent `said` entry in a case (#15067). */
export interface CaseSayBody {
  kind: "said";
  standing_secret: string;
  from_standing: { realm: string; standing_seq: number };
  body: string;
}

/** POST /cases/v1/rooms/{id}/entries — seated `said` attested by the seat's channel secret. */
export function caseSay(
  base: string,
  id: string,
  body: CaseSayBody,
  init: Init,
): Promise<Answer<TakeAnswer>> {
  return ask(`${room(base, id)}/entries`, "POST", init, body);
}
