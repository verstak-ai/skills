// The graph area of the api, /graph/v1: the account's graph list and a node by its number
// (graph @nks/nks-dev, nodes #12838, #12640).
import { type Answer, areaRoot, ask, type Init, read, rowOf } from "./door.ts";

/** A page of the graph list: `cursor` from the page before, when it said there is more. */
export interface RealmsQuery {
  limit: number;
  cursor?: string | null;
}

/** One graph of the list — the fields of the contract's Realm the bridge reads, each as typed. */
export interface Realm {
  id?: string;
  short_id?: number;
  slug?: string;
  name?: string;
  owner_handle?: string | null;
}

/** A page of the graph list: its graphs and the cursor of the next page; null — the last page. */
export interface RealmsPage {
  items: Realm[];
  cursor: string | null;
}

const text = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);

function realmOf(v: unknown): Realm | null {
  const x = rowOf(v);
  if (!x) return null;
  return {
    id: text(x.id),
    short_id: typeof x.short_id === "number" ? x.short_id : undefined,
    slug: text(x.slug),
    name: text(x.name),
    owner_handle: x.owner_handle === null ? null : text(x.owner_handle),
  };
}

/**
 * The list's answer as a page: `{items}` with `next_cursor` (or `cursor`) while there is more —
 * a bare array is one whole page; an item that is no object is dropped; null — not a list.
 */
export function realmsPageOf(v: unknown): RealmsPage | null {
  const page = rowOf(v);
  const listed: unknown = Array.isArray(v) ? v : page?.items;
  if (!Array.isArray(listed)) return null;
  const more = page?.next_cursor ?? page?.cursor;
  return {
    items: listed.map(realmOf).filter((r) => r !== null),
    cursor: typeof more === "string" && more ? more : null,
  };
}

/** GET /graph/v1/realms?limit=L[&cursor=C]. */
export function listRealms(
  base: string,
  q: RealmsQuery,
  init: Init,
): Promise<Answer<RealmsPage | null>> {
  const more = q.cursor ? `&cursor=${encodeURIComponent(q.cursor)}` : "";
  const url = `${areaRoot(base, "graph")}/realms?limit=${q.limit}${more}`;
  return read(url, "GET", init, realmsPageOf);
}

/** The flat node view, the fields its readers take (observed on API 0.185.4). */
export interface NodeView {
  seq?: unknown;
  node_type?: unknown;
  is_active?: unknown;
  manifested_as?: unknown;
}

/** GET /graph/v1/nodes/{seq} — the graph rides X-NKS-Realm in the caller's headers. */
export function readNode(base: string, seq: number, init: Init): Promise<Answer<NodeView | null>> {
  return ask(`${areaRoot(base, "graph")}/nodes/${seq}`, "GET", init);
}
