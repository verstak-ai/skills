// Read-only local demands (graph @nks/nks-dev, nodes #9957, #9958, #8202).
import { type Answer, type Init } from "../shared/api/door.ts";
import { type InviteQueue, realmInvites } from "../shared/api/orchestra.ts";
import { myOrders } from "../shared/api/orders.ts";
import { publicRealm } from "../shared/public-address.ts";
import { object, type OpenOrder, openOrder, startRow, stopRow } from "./demand-rows.ts";
import { allRealms } from "./orchestra-names.ts";
import { ORCHESTRA_SESSION_HEADER, ORCHESTRA_SESSION_ID } from "./orchestra-session.ts";
import { realmIndexOf, shortIn } from "./realmindex.ts";

export interface Demands {
  schema_version: 1;
  observed_at: string;
  scope: { realms: string[]; orders: "own_account" };
  start: Record<string, unknown>[];
  stop: Record<string, unknown>[];
  complete: boolean;
  errors: { source: string; realm?: string; code: string }[];
}

const LIMIT = 200;
const MAX_PAGES = 50;
/** Full invites responses held only by one tact, bound to its API and account (#9958). */
export interface TactInvites {
  base: string;
  token: string;
  responses: { realm: string; body: InviteQueue }[];
}
/** One read; the answer as the door's module reads it — null when not its form. */
async function get<T>(
  token: string,
  door: (init: Init) => Promise<Answer<T>>,
  control = false,
): Promise<T> {
  const r = await door({
    headers: {
      authorization: `Bearer ${token}`,
      ...(!control ? { [ORCHESTRA_SESSION_HEADER]: ORCHESTRA_SESSION_ID } : {}),
    },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`http_${r.status}`);
  return r.json();
}
/** The items of a list the module read; a list not of its form — invalid_items. */
function items<T>(body: { items: T[] } | null): T[] {
  if (!body) throw new Error("invalid_items");
  return body.items;
}
/** Do not expose response bodies, arbitrary exception text, or server-owned fields. */
function code(e: unknown): string {
  const s = e instanceof Error ? e.message : "";
  return /^(http_\d{3}|invalid_\w+|missing_identifier|pagination_\w+)$/.test(s) ? s : "read_failed";
}

export async function readDemands(
  base: string,
  token: string | null,
  requested: string[],
  boundary: string[],
  gone?: { gone: boolean },
  /** Every open order of the account, any graph — the projection keeps the boundary's only. */
  owned?: OpenOrder[],
  invited?: TactInvites,
): Promise<Demands> {
  const realms = [...new Set(requested.map((s) => s.trim()))];
  const result: Demands = {
    schema_version: 1,
    observed_at: new Date().toISOString(),
    scope: { realms, orders: "own_account" },
    start: [],
    stop: [],
    complete: true,
    errors: [],
  };
  const error = (source: string, why: string, realm?: string): void => {
    result.complete = false;
    result.errors.push({ source, ...(realm ? { realm } : {}), code: why });
  };
  if (!realms.length || realms.some((r) => !r)) {
    error("scope", "outside_boundary");
    return result;
  }
  // Calls and orders name their graph rN; the scope and the errors keep the caller's spelling. A
  // bad name is that graph's error alone: the other graphs are read (#8202).
  const readable = realms.filter((r) => {
    if (/^@[^/\s]+\/[^/\s]+$/.test(r) || /^r[1-9]\d*$/.test(r)) return true;
    error("scope", "invalid_realm", r);
    return false;
  });
  // One spelling on both sides decides by itself; a list is asked only where the spellings differ
  // or a full name has to be read as rN — a tact, all of whose names are rN, asks none (#15492).
  const alike = (r: string): boolean =>
    boundary.every((b) => b.trim().startsWith("@") === r.startsWith("@"));
  const named = readable.filter((r) => {
    if (boundary.includes(r) || !alike(r)) return true;
    error("scope", "outside_boundary", r);
    return false;
  });
  /** rN → the caller's own spelling, one per graph. */
  const inside = new Map<string, string>();
  if (named.every((r) => publicRealm(r) && boundary.includes(r)))
    for (const r of named) inside.set(r, r);
  else {
    if (!base || !token) {
      error("connection", "unavailable");
      return result;
    }
    try {
      const index = realmIndexOf(items(await allRealms(base, (door) => get(token, door))));
      const held = new Set(boundary.map((r) => shortIn(index, r)));
      for (const name of named) {
        const realm = shortIn(index, name);
        if (!realm) error("scope", "realm_unknown", name);
        else if (!held.has(realm)) error("scope", "outside_boundary", name);
        else if (!inside.has(realm)) inside.set(realm, name);
      }
    } catch (e) {
      error("scope", code(e));
      return result;
    }
  }
  const graphs = [...inside.keys()];
  if (!graphs.length) return result;
  if (!base || !token) {
    error("connection", "unavailable");
    return result;
  }
  if (
    invited &&
    (invited.base !== base ||
      invited.token !== token ||
      invited.responses.length !== graphs.length ||
      graphs.some((realm) => invited.responses.filter((r) => r.realm === realm).length !== 1))
  ) {
    error("invites", "invalid_snapshot");
    return result;
  }
  for (const [realm, name] of inside) {
    if (gone?.gone) {
      error("caller", "gone");
      return result;
    }
    try {
      const body = invited
        ? (invited.responses.find((r) => r.realm === realm)?.body ?? null)
        : await get(token, (i) => realmInvites(base, realm, i));
      // This door returns the complete list, not a cursor tape (#4951).
      const rows = items(body).map((v) => startRow(v, realm));
      result.start.push(...rows);
    } catch (e) {
      error("invites", code(e), name);
    }
  }
  let since = 0;
  try {
    for (let n = 0; n < MAX_PAGES; n++) {
      if (gone?.gone) throw new Error("caller_gone");
      const q = { open: true as const, limit: LIMIT, ...(since ? { since } : {}) };
      const body = object(await get(token, (i) => myOrders(base, q, i), true));
      if (!Array.isArray(body.items)) throw new Error("invalid_items");
      const rows: unknown[] = body.items;
      if (!rows.length) return result;
      const projected = rows.map((v) => stopRow(v, graphs)).filter((v) => v !== null);
      owned?.push(...rows.map(openOrder));
      result.stop.push(...projected);
      const next = body.next_since;
      if (typeof next !== "number" || !Number.isSafeInteger(next) || next <= since)
        throw new Error("pagination_stalled");
      since = next;
    }
    throw new Error("pagination_limit");
  } catch (e) {
    error("orders", code(e));
  }
  return result;
}
