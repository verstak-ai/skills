// The one gate between a door and its clients (graph @nks/nks-dev, nodes #7519, #7579, #8223).
// Every delivery out of a door — a live frame (hold.ts deliverTo), a stale, wake or room batch its
// timer fires (doorout.ts batchOut), the ring an attaching watchdog gets (door.ts) — passes
// giveOut: to no one if its seat is gone or its stop is heard, held while the gate is closed.
// The gate closes when the socket drops (hold.ts expectHello) and at every hello, and opens when
// the open stop orders read after the latest hello is through: an order the socket missed is
// executed by that read and cuts its seat (stophold.ts heardStop) before anything held goes out.
// Held deliveries go out in their original order, each asking the cut again — never
// re-addressed. Each page of the read is bounded by the answer's timeout: a page that does not
// answer opens the gate; a pass that hit its page cap goes on from the cursor it reached, the
// gate still closed. A read the api did not answer is tried again on a growing pause, a bounded
// number of times, until the next hello or drop. The bridge's own words (stop, release, hello,
// notes) never pass the gate.
import { scoped } from "../shared/scope.ts";
import { isCut } from "./endedseats.ts";
import { standingLog } from "./store.ts";

const RETRY_MS = [1000, 2000, 5000, 15_000, 30_000];

/**
 * One read pass from `from` (absent — the home's cursor): `paged(ok)` once its pages are through,
 * ok false — the api was not reached; `paged(ok, next)` — its page cap reached, more from `next`;
 * `asking` before each page.
 */
export type Read = (
  paged: (ok: boolean, next?: number) => void,
  asking: () => void,
  from?: number,
) => void;

/** Passes of one read that hit their page cap and go on, at most; past them — not through. */
const MAX_PASSES = 20;

type Seat = { key: string; closed: boolean; handedOver?: boolean };
type Framed = { type?: unknown; id?: unknown } | null;
interface Held {
  door: Seat | null;
  frame: Framed;
  give: () => void;
  /** the server's frames it carries, as they came: a daemon handover spools them (spillHeld) */
  raws: string[];
  /**
   * a batch, given as it is (doorout.ts batchOut) — a live frame is judged again when given
   * (hold.ts deliverTo: a copy already in the ring is not raised), a batch is not
   */
  batch: boolean;
}

const G = scoped(() => ({
  open: true,
  /** each drop and hello begins an epoch: only the read of the latest one opens the gate */
  epoch: 0,
  held: [] as Held[],
  draining: false,
  retry: null as ReturnType<typeof setTimeout> | null,
}));

/** The socket dropped: nothing is given until the orders read after the next hello is through. */
export function closeOnDrop(): void {
  G.epoch++;
  G.open = false;
}

/**
 * A hello: the gate closes, the read now; it opens once the read's pages are through. The bound
 * is per page — `bound` ms from each page asked: pages that keep answering keep it closed, a
 * page that does not answer within it opens it.
 */
export function readOnHello(read: Read, bound: number): void {
  const epoch = ++G.epoch;
  G.open = false;
  if (G.retry) clearTimeout(G.retry);
  G.retry = null;
  let t: ReturnType<typeof setTimeout> | null = null;
  const lift = (): void => {
    if (t) clearTimeout(t);
    if (G.epoch === epoch) openGate();
  };
  const arm = (): void => {
    if (t) clearTimeout(t);
    t = setTimeout(lift, bound);
    t.unref?.();
  };
  arm();
  attempt(read, epoch, 0, lift, arm);
}

function attempt(
  read: Read,
  epoch: number,
  tries: number,
  paged: () => void,
  asking: () => void = () => {},
  from?: number,
  passes = 0,
): void {
  read(
    (ok, next) => {
      // A pass that hit its page cap goes on from where it stopped, the gate still closed.
      if (ok && next !== undefined && G.epoch === epoch && passes + 1 < MAX_PASSES)
        return attempt(read, epoch, tries, paged, asking, next, passes + 1);
      paged();
      if ((ok && next === undefined) || tries >= RETRY_MS.length || G.epoch !== epoch) return;
      const t = setTimeout(() => {
        G.retry = null;
        if (G.epoch === epoch) attempt(read, epoch, tries + 1, () => {});
      }, RETRY_MS[tries]);
      t.unref?.();
      G.retry = t;
    },
    asking,
    from,
  );
}

/** The gate opens: what it held goes out in its order, each asking the cut again. */
function openGate(): void {
  G.open = true;
  if (G.draining) return;
  G.draining = true;
  try {
    while (G.open && G.held.length) {
      const h = G.held.shift() as Held;
      if (!h.door || !cutFor(h.door, h.frame)) h.give();
    }
  } finally {
    G.draining = false;
  }
}

/**
 * A frame for `door` goes to no one (true): its seat is gone or its stop heard — a line in
 * standings.log. hello goes on.
 */
export function cutFor(door: Seat, frame: Framed): boolean {
  if (frame?.type === "hello" || !(door.closed || isCut(door.key))) return false;
  const id = typeof frame?.id === "string" ? frame.id : "?";
  const why = door.closed ? "its seat is gone" : "its stop order is heard";
  standingLog(`frame ${id} for ${door.key} not given: ${why}`);
  return true;
}

/**
 * The one way out of a door (`door`; null — the cut is the caller's) toward its clients: true —
 * taken, to no one (cut) or held, `give` runs once the gate opens, in order; false — give now.
 */
export function giveOut(
  door: Seat | null,
  frame: Framed,
  give: () => void,
  raws: string[] = [],
  batch = false,
): boolean {
  if (frame?.type === "hello") return false;
  if (door && cutFor(door, frame)) return true;
  if (G.draining || (G.open && !G.held.length)) return false;
  G.held.push({ door, frame, give, raws, batch });
  return true;
}

/**
 * The daemon hands the session's seat over (handoff.ts): what the gate holds would die with this
 * bridge's memory — the server counts it delivered — so its frames go to the handover spool
 * first, in their order, and the successor gives them through its own gate; a frame of a seat
 * whose stop is heard or which was released goes to no one. How many went.
 */
export function spillHeld(put: (raw: string) => void): number {
  let n = 0;
  for (const h of G.held.splice(0)) {
    // Its seat's stop heard, or its seat released (closed, not for this handover): to no one.
    if (h.door && (isCut(h.door.key) || (h.door.closed && !h.door.handedOver))) continue;
    for (const raw of h.raws) {
      put(raw);
      n++;
    }
  }
  return n;
}

/**
 * The ids of the frames of batches the gate holds: a watchdog's ring replay leaves them out — a
 * batch fired while the gate was closed still has its frames in the ring, and it is given as it
 * is, so they come with it. A held live frame is not left out: given, it is judged again
 * (fanout.ts) and a copy the ring holds keeps it from being raised — the ring's copy goes.
 */
export function heldIds(): Set<string> {
  const ids = new Set<string>();
  for (const h of G.held.filter((x) => x.batch))
    for (const raw of h.raws) {
      try {
        const id = (JSON.parse(raw) as { id?: unknown }).id;
        if (typeof id === "string") ids.add(id);
      } catch {
        /* not a frame's JSON: no id to leave out */
      }
    }
  return ids;
}

/**
 * A watchdog's ring (door.ts: it asks the cut per frame) — now, or once the gate opens, before
 * what the gate holds: the ring is what went out before the gate closed, the held deliveries then
 * reach that watchdog live, each once and in order, however many — the ring keeps only the last.
 */
export function whenOrdersRead(then: () => void): void {
  if (G.draining || (G.open && !G.held.length)) return then();
  G.held.unshift({ door: null, frame: null, give: then, raws: [], batch: false });
}
