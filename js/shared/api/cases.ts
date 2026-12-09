// The cases area of the api: a case's own status and its journal (graph @nks/nks-dev, nodes
// #12838, #12640). The page form is the api holder's (#48 in the graph's case).
import { type Answer, ask, type Init } from "./door.ts";

const room = (base: string, id: string): string => `${base}/rooms/${encodeURIComponent(id)}`;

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

/** GET /rooms/{id}/history?since=N&limit=L&advance=false — the reader's cursor does not move. */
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

/** GET /rooms/{id} — the case with its status. */
export function caseOf(base: string, id: string, init: Init): Promise<Answer<unknown>> {
  return ask(room(base, id), "GET", init);
}
