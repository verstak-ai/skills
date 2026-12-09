// The graph area of the api: the account's graph list and a node by its number (graph
// @nks/nks-dev, nodes #12838, #12640).
import { type Answer, ask, type Init, type Listed } from "./door.ts";

/** A page of the graph list: `cursor` from the page before, when it said there is more. */
export interface RealmsQuery {
  limit: number;
  cursor?: string | null;
}

/** GET /realms?limit=L[&cursor=C]. */
export function listRealms(
  base: string,
  q: RealmsQuery,
  init: Init,
): Promise<Answer<Listed<unknown>>> {
  const more = q.cursor ? `&cursor=${encodeURIComponent(q.cursor)}` : "";
  return ask(`${base}/realms?limit=${q.limit}${more}`, "GET", init);
}

/** The flat node view, the fields its readers take (observed on API 0.185.4). */
export interface NodeView {
  seq?: unknown;
  node_type?: unknown;
  is_active?: unknown;
  manifested_as?: unknown;
}

/** GET /nodes/{seq} — the graph rides X-NKS-Realm in the caller's headers. */
export function readNode(base: string, seq: number, init: Init): Promise<Answer<NodeView | null>> {
  return ask(`${base}/nodes/${seq}`, "GET", init);
}
