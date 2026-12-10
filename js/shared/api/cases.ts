// The cases area of the api, /cases/v1: a case's own status and its journal (graph
// @nks/nks-dev, nodes #12838, #12640). The page form is the api holder's (#48 in the graph's
// case). The orchestrator's queues of a graph are doors of this area too — orchestra.ts.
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
  room: string;
  invite: number;
}

/** A take's answer: 201 {room, entry_id}; a refusal's code rides the body. */
export type TakeAnswer = { room?: unknown; entry_id?: unknown; code?: unknown } & Refusal;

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
  return read(room(base, id), "GET", init, caseViewOf);
}
