// The account's stop orders and their answers — doors of the places area, /places/v1 (graph
// @nks/nks-dev, nodes #12838, #12640, #7509, #7579): read page by page by next_since, answered
// one by one.
import { type Answer, areaRoot, ask, type Init, read, rowOf } from "./door.ts";

const orders = (base: string): string => `${areaRoot(base, "places")}/me/orders`;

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

/** GET /places/v1/me/orders?[open=true&]limit=L[&since=N]. */
export function myOrders(base: string, q: OrdersQuery, init: Init): Promise<Answer<OrdersPage>> {
  const p = [
    ...(q.open ? ["open=true"] : []),
    `limit=${q.limit}`,
    ...(q.since !== undefined ? [`since=${q.since}`] : []),
  ];
  return ask(`${orders(base)}?${p.join("&")}`, "GET", init);
}

/** One answer to an order: its state, the reason, an idempotency key. */
export interface AckBody {
  state: string;
  reason_code?: string;
  client_id: string;
}

/** The order as it stands after the answer (the contract's OrderView), the fields read. */
export interface OrderView {
  id: string;
  state: string;
  /** True when the answer repeated what already stood. */
  idempotent_noop: boolean;
}

/** The ack answer: id and state strings; else null. */
export function orderViewOf(v: unknown): OrderView | null {
  const x = rowOf(v);
  if (typeof x?.id !== "string" || typeof x.state !== "string") return null;
  return { id: x.id, state: x.state, idempotent_noop: x.idempotent_noop === true };
}

/** POST /places/v1/me/orders/{id}/ack. */
export function ackOrder(
  base: string,
  id: string,
  body: AckBody,
  init: Init,
): Promise<Answer<OrderView | null>> {
  return read(`${orders(base)}/${encodeURIComponent(id)}/ack`, "POST", init, orderViewOf, body);
}
