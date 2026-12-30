// Case reads use the same authenticated orchestrator identity as invites and raised (#10995).
// The page form is the api holder's (#48 in the graph's case): GET
// /cases/v1/rooms/{id}/history?since=N&limit ≤ 200 → {items, cursor, numbering:"case"} —
// cursor is the number of the last covered entry, or the former one when nothing new came; the
// end is an empty items with the cursor unmoved. The whole page form lives in the parser below
// (the case's status — in the cases module) — the rest of the code reasons over parsed entries
// only, so a changed page never reaches past this file. Every history read
// carries since and advance=false: the reader holds no seat, and the platform's own cursor
// must not move — without since a one-seat account would read from that seat's cursor instead.
import { caseHistory, caseOf, type CaseView } from "../shared/api/cases.ts";
import { type Answer, type Init, ruleOf } from "../shared/api/door.ts";
import { positiveSeq, publicRealm, seatKey } from "../shared/public-address.ts";
import { ORCHESTRA_SESSION_HEADER, ORCHESTRA_SESSION_ID } from "./orchestra-session.ts";

/** The raised door's own cap (#6010); the case door shares it. */
const LIMIT = 200;
const TIMEOUT_MS = 10_000;

/** One case-door GET under the orchestrator identity; a refusal's rule rides the error. A
 * 409 standing_required under advance=false cannot happen by the holder's word — its arrival
 * is an api defect, said aloud in the journal and named in the error. */
export async function caseGet<T>(
  token: string,
  door: (init: Init) => Promise<Answer<T>>,
): Promise<T> {
  const res = await door({
    headers: {
      authorization: `Bearer ${token}`,
      [ORCHESTRA_SESSION_HEADER]: ORCHESTRA_SESSION_ID,
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.ok) return res.json();
  if (res.status === 409 && (await ruleOf(res)) === "standing_required") {
    process.stderr.write("case_history_standing_required_under_advance_false\n");
    throw new Error("api_defect_standing_required");
  }
  throw new Error(String(res.status));
}

/** One journal entry as the tact reasons over it: the page's own fields, parsed. */
export interface CaseEntry {
  /** The entry's number in the case — the journal's own numbering. */
  n: number;
  kind: string;
  /** When it was made, by the server's clock (epoch ms); null — the entry names no moment. */
  at: number | null;
  to_standing_id: string | null;
  to_karta_node_id: string | null;
  in_reply_to: number | null;
  author_standing_id: string | null;
  author_karta_node_id: string | null;
  author_user_id: string | null;
  author: string | null;
  key: string | null;
  verdict: string | null;
  /** The line's own term. */
  due: string | null;
  body_pending: boolean;
  aborted: boolean;
  /** The left's own reason, from payload (revoked, expired, unheard). */
  reason: string | null;
  /** The left seat's role and the account that ended it, from payload karta.id and by.user. */
  karta_id: string | null;
  by_user: string | null;
  /** The seat whose session revoked it, from payload by.id: absent — no seat's session did. */
  by_standing: string | null;
  /** The seat the left seat was raised next to, from payload satellite_of: absent — none. */
  satellite_of: string | null;
  /** Who ended the seat (nks-api f55a8162, #4949): self — by its socket's token (a stop, a
   * harness event, the bridge's life check), person — a human or the front; absent — the platform. */
  ended_by: string | null;
  /** The seat's end reason: gone, silent, session_ended; absent — none of its own. */
  ended_reason: string | null;
  /** The harness event that ended it (process_died, session_closed…), only for an end by event. */
  harness_event: string | null;
  /** A platform invite's cause and the seat whose end opened it, from payload (ownerless). */
  cause: string | null;
  gone_standing: string | null;
}

const text = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const number = (v: unknown): number | null =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null;
const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const field = (v: unknown, k: string): string | null => text(record(v)[k]);

function entryOf(v: unknown, realm: unknown): CaseEntry {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("invalid_entry");
  const e = v as Record<string, unknown>;
  const n = number(e.id);
  const kind = text(e.kind);
  if (!n || !kind) throw new Error("invalid_entry");
  const p = record(e.payload);
  const role = (n: unknown) => (publicRealm(realm) && positiveSeq(n) ? `${realm}#${n}` : null);
  return {
    n,
    kind,
    at: Date.parse(text(e.at) ?? "") || null,
    to_standing_id: seatKey(e.to_standing) || null,
    to_karta_node_id: role(e.to_karta_seq),
    in_reply_to: number(e.in_reply_to),
    author_standing_id: seatKey(e.author_standing) || null,
    author_karta_node_id: role(e.author_karta_seq),
    author_user_id: positiveSeq(e.author_user_seq) ? String(e.author_user_seq) : null,
    author: text(e.author),
    key: field(e.line, "key"),
    verdict: field(e.line, "verdict"),
    due: field(e.line, "due") ?? field(e.line, "due_at"),
    body_pending: e.body_pending === true,
    aborted: e.aborted === true,
    reason: text(p.reason),
    karta_id: role(record(p.karta).seq),
    by_user: positiveSeq(record(p.by).user_seq) ? String(record(p.by).user_seq) : null,
    by_standing: seatKey(p.by) || null,
    // Only the shape LAB writes — a non-empty id string; any other shape counts as absent.
    satellite_of: seatKey(p.satellite_of) || null,
    ended_by: text(p.ended_by),
    ended_reason: text(p.ended_reason),
    harness_event: text(p.harness_event),
    cause: text(p.cause),
    gone_standing: seatKey(p.gone_standing) || null,
  };
}

/** One history page → its entries and its cursor; a page that is not the form refuses. */
export function parseCasePage(body: unknown): { entries: CaseEntry[]; cursor: number } {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("history_not_page");
  const page = body as { items?: unknown; cursor?: unknown };
  if (!Array.isArray(page.items)) throw new Error("history_not_list");
  const entries = page.items.map((v) => entryOf(v, record(body).realm));
  if (typeof page.cursor !== "number" || !Number.isSafeInteger(page.cursor) || page.cursor < 0)
    throw new Error("invalid_cursor");
  return { entries, cursor: page.cursor };
}

/** A case's lifecycle → open|closed: closing still lives, abandoned is a close (#10995); a
 * status the cases module did not read as one of the four — case_status_unknown. */
export function openOrClosed(view: CaseView | null): "open" | "closed" {
  const s = view?.status;
  if (s === "open" || s === "closing") return "open";
  if (s === "closed" || s === "abandoned") return "closed";
  throw new Error("case_status_unknown");
}

/** The case journal from a cursor, page by page until the page comes back empty with the
 * cursor unmoved; the answer's cursor is the last covered entry's number. */
type CaseRef = { realm: string; room: string };
function scopedCase(i: Init, { realm, room }: CaseRef): Init {
  if (!publicRealm(realm) || !positiveSeq(Number(room)) || String(Number(room)) !== room)
    throw new Error("invalid_case_address");
  return { ...i, headers: { ...i.headers, "x-nks-realm": realm } };
}
export async function readCaseHistory(
  base: string,
  token: string,
  ref: CaseRef,
  since?: number,
): Promise<{ entries: CaseEntry[]; cursor: number }> {
  if (since !== undefined && (!Number.isSafeInteger(since) || since < 0))
    throw new Error("invalid_cursor");
  let cursor = since ?? 0;
  const out: CaseEntry[] = [];
  for (;;) {
    const since = cursor;
    const body = await caseGet(token, (i) =>
      caseHistory(base, ref.room, { since, limit: LIMIT }, scopedCase(i, ref)),
    );
    if (body.realm !== ref.realm || body.room_seq !== Number(ref.room))
      throw new Error("case_address_mismatch");
    const page = parseCasePage(body);
    if (!page.entries.length) return { entries: out, cursor };
    if (page.cursor <= cursor) throw new Error("history_stalled");
    out.push(...page.entries);
    cursor = page.cursor;
  }
}

/** The case's own status — open or closed — by its REST door. */
export async function readCaseStatus(
  base: string,
  token: string,
  ref: CaseRef,
): Promise<"open" | "closed"> {
  return openOrClosed(await caseGet(token, (i) => caseOf(base, ref.room, scopedCase(i, ref))));
}
