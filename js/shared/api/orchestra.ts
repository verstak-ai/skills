// The orchestrator's queues of a graph — doors of the cases area, /cases/v1 (graph
// @nks/nks-dev, nodes #12838, #12640; the doors #4951 invites and #6010 raised). The graph's own
// spelling rides the path, URL-encoded.
import { type Answer, areaRoot, type Init, read, type Row, rowOf } from "./door.ts";

const realm = (base: string, r: string): string =>
  `${areaRoot(base, "cases")}/realms/${encodeURIComponent(r)}`;

/** Every item a plain object, or null. */
const rowsOf = (v: unknown): Row[] | null => {
  if (!Array.isArray(v)) return null;
  const rows = v.map(rowOf);
  return rows.every((r) => r !== null) ? (rows as Row[]) : null;
};

/** A raise refusal on a call — the last of each account (#12929). */
export interface InviteRefusal {
  reason: string;
  by_user: string;
  at: string | null;
  entry_id: number | null;
}

/** One open invitation (the contract's InviteView); its fields the local projection reads. */
export type InviteView = Row & { refusals?: InviteRefusal[] };

/** The complete queue of open invitations of a graph (InviteQueue). */
export interface InviteQueue {
  items: InviteView[];
}

/** A call's refusals: those with a reason and an account; an absent or other list — none. */
export function refusalsOf(v: unknown): InviteRefusal[] {
  return (Array.isArray(v) ? v : []).flatMap((x) => {
    const r = rowOf(x);
    if (typeof r?.reason !== "string" || typeof r.by_user !== "string") return [];
    return [
      {
        reason: r.reason,
        by_user: r.by_user,
        at: typeof r.at === "string" ? r.at : null,
        entry_id: typeof r.entry_id === "number" ? r.entry_id : null,
      },
    ];
  });
}

/** The invites answer: `{items}` of objects, each item's refusals read; any other form — null. */
export function inviteQueueOf(v: unknown): InviteQueue | null {
  const items = rowsOf(rowOf(v)?.items);
  return items
    ? {
        items: items.map((i) =>
          i.refusals === undefined ? i : { ...i, refusals: refusalsOf(i.refusals) },
        ),
      }
    : null;
}

/** GET /cases/v1/realms/{realm}/invites — the complete list of open invitations, not a tape. */
export function realmInvites(
  base: string,
  r: string,
  init: Init,
): Promise<Answer<InviteQueue | null>> {
  return read(`${realm(base, r)}/invites`, "GET", init, inviteQueueOf);
}

/** A raised tape read: ?limit ≤ 200 (#6010), from a cursor when there is one. */
export interface RaisedQuery {
  limit: number;
  since?: string | null;
}

/** One signal of the raised tape (the contract's RaisedSignal); `cause` names what happened. */
export type RaisedSignal = Row & { cause?: unknown };

/** A page of the raised tape: its signals and where it ended — null when the page names none. */
export interface RaisedPage {
  items: RaisedSignal[];
  cursor: string | null;
}

/** The raised answer: `{items, cursor}` — items objects, a cursor absent, null or a non-empty
 * string; any other form — null. */
export function raisedPageOf(v: unknown): RaisedPage | null {
  const page = rowOf(v);
  const items = rowsOf(page?.items);
  const cursor = page?.cursor ?? null;
  if (!items || (cursor !== null && (typeof cursor !== "string" || !cursor))) return null;
  return { items, cursor };
}

/** GET /cases/v1/realms/{realm}/raised?limit=L[&since=C] — the raised tape from a cursor. */
export function realmRaised(
  base: string,
  r: string,
  q: RaisedQuery,
  init: Init,
): Promise<Answer<RaisedPage | null>> {
  const p = new URLSearchParams({ limit: String(q.limit) });
  if (q.since) p.set("since", q.since);
  return read(`${realm(base, r)}/raised?${p}`, "GET", init, raisedPageOf);
}
