// The account's stop orders and their answers — doors of the places area, /places/v1 (graph
// @nks/nks-dev, nodes #12838, #12640, #7509, #7579): read page by page by next_since, answered
// one by one.
import { orderKey, positiveSeq, seatKey } from "../public-address.ts";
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
  client_key: string;
  standing_seq: number;
  holder_gen: number;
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
  if (
    !x ||
    !orderKey(x) ||
    !seatKey(x) ||
    !positiveSeq(x.holder_gen) ||
    typeof x.state !== "string"
  )
    return null;
  return { id: orderKey(x), state: x.state, idempotent_noop: x.idempotent_noop === true };
}

/** POST /places/v1/me/orders/{id}/ack. */
export function ackOrder(
  base: string,
  id: string,
  body: AckBody,
  init: Init,
): Promise<Answer<OrderView | null>> {
  const [realm, seq] = id.split("-o");
  if (
    orderKey({ realm, order_seq: Number(seq) }) !== id ||
    !id ||
    new Headers(init.headers).get("x-nks-realm") !== realm
  )
    throw new Error("invalid_order_address");
  return read(
    `${orders(base)}/${seq}/ack`,
    "POST",
    init,
    (v) => {
      const row = rowOf(v);
      if (
        !row ||
        orderKey(row) !== id ||
        row.standing_seq !== body.standing_seq ||
        row.holder_gen !== body.holder_gen ||
        row.state !== body.state
      )
        return null;
      return orderViewOf(row);
    },
    body,
  );
}
