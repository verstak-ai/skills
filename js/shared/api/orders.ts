// The account's stop orders and their answers (graph @nks/nks-dev, nodes #12838, #12640,
// #7509, #7579): read page by page by next_since, answered one by one.
import { type Answer, ask, type Init } from "./door.ts";

/** A page of the account's orders: open only, or every state; `since` past the cursor. */
export interface OrdersQuery {
  open?: true;
  limit: number;
  since?: number;
}

/** A page of orders and the cursor of the next. */
export interface OrdersPage {
  items?: unknown;
  next_since?: unknown;
  [k: string]: unknown;
}

/** GET /me/orders?[open=true&]limit=L[&since=N]. */
export function myOrders(base: string, q: OrdersQuery, init: Init): Promise<Answer<OrdersPage>> {
  const p = [
    ...(q.open ? ["open=true"] : []),
    `limit=${q.limit}`,
    ...(q.since !== undefined ? [`since=${q.since}`] : []),
  ];
  return ask(`${base}/me/orders?${p.join("&")}`, "GET", init);
}

/** One answer to an order: its state, the reason, an idempotency key. */
export interface AckBody {
  state: string;
  reason_code?: string;
  client_id: string;
}

/** POST /me/orders/{id}/ack. */
export function ackOrder(
  base: string,
  id: string,
  body: AckBody,
  init: Init,
): Promise<Answer<unknown>> {
  return ask(`${base}/me/orders/${encodeURIComponent(id)}/ack`, "POST", init, body);
}
