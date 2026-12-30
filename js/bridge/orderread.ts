// The open stop orders read (graph @nks/nks-dev, nodes #7509, #7579): GET
// <api>/places/v1/me/orders with the account's key, page by page by next_since, from the cursor kept in the bridge's home.
import { myOrders } from "../shared/api/orders.ts";
import { orderKey, positiveSeq, seatKey } from "../shared/public-address.ts";
import { headers, type Order, TIMEOUT_MS } from "./orderack.ts";
import { readSince, settled, writeSince } from "./orderjournal.ts";
import { log } from "./streams.ts";

const PAGE = 200;
/** A bound on one read: so many pages of open orders is a fault, not a queue. */
const MAX_PAGES = 50;

/** One page of the account's open stop orders past `since`; null when the api is not reached. */
async function ordersPage(
  base: string,
  since: number,
): Promise<{ orders: Order[]; next: number } | null> {
  try {
    const res = await myOrders(
      base,
      { open: true, limit: PAGE, ...(since ? { since } : {}) },
      { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (!res.ok) return null;
    const body = await res.json();
    if (
      !Array.isArray(body.items) ||
      body.items.some((x) => !orderKey(x) || !seatKey(x) || !positiveSeq(x.holder_gen))
    )
      return null;
    const orders = body.items
      .map((x) => x as Record<string, unknown>)
      .map((x) => ({
        id: orderKey(x),
        standing_id: seatKey(x),
        holder_gen: Number(x.holder_gen),
        ...(typeof x.seq === "number" ? { seq: x.seq } : {}),
        ...(typeof x.reason_code === "string" ? { reason_code: x.reason_code } : {}),
        ...(typeof x.by === "string" ? { by: x.by } : {}),
        ...(typeof x.issued_at === "string" ? { issued_at: x.issued_at } : {}),
        ...(typeof x.ack_window_seconds === "number"
          ? { ack_window_seconds: x.ack_window_seconds }
          : {}),
      }));
    const next = typeof body.next_since === "number" ? body.next_since : since;
    return { orders, next };
  } catch {
    return null;
  }
}

/**
 * The account's open stop orders, page by page by next_since while a page brings items; each
 * page goes to `take` as it comes. The read starts at the home's cursor; once what `take`
 * started has ended, the cursor moves over the leading orders settled on this disk
 * (orderjournal.ts readSince) — another session's order holds it where it is. One pass reads at
 * most MAX_PAGES pages: `paged(ok)` — the pages are taken, ok false — a page the api did not
 * answer; `paged(true, next)` — the cap reached while the cursor still moved: the next pass goes
 * on from `next` (the caller's call with `from`), and only the first pass moves the home's cursor.
 * `asking` — a page is asked now.
 */
export async function readOpenOrders(
  base: string,
  take: (orders: Order[]) => Promise<void>[],
  paged: (ok: boolean, next?: number) => void = () => {},
  asking: () => void = () => {},
  from?: number,
): Promise<void> {
  const start = from ?? readSince(base);
  const read: Order[] = [];
  const running: Promise<void>[] = [];
  let since = start;
  let ok = true;
  let through = false;
  for (let n = 0; n < MAX_PAGES && !through; n++) {
    asking();
    const page = await ordersPage(base, since);
    if (!page) ok = false;
    through = !page?.orders.length || page.next <= since;
    if (!page?.orders.length) break;
    read.push(...page.orders);
    running.push(...take(page.orders));
    since = page.next;
  }
  if (!through) log(`open stop orders: ${MAX_PAGES} pages read and more remain — read on`);
  paged(ok, through ? undefined : since);
  if (from !== undefined) return; // an earlier pass's orders may be open: the cursor stays
  await Promise.allSettled(running);
  let floor = start;
  for (const o of read) {
    if (typeof o.seq !== "number" || !settled(base, o.id)) break;
    floor = Math.max(floor, o.seq);
  }
  if (floor > start) writeSince(base, floor);
}
