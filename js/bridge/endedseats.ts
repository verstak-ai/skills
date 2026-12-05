// The journal of ended seats (graph @nks/nks-dev, nodes #7439, #11030): every standing_ended
// frame and stop order names a seat id, known to the bridge or not — a seat a register move
// is about to register may not be held yet (a disk return's seat beside) or its turn may come
// after the frame. Each id is kept a short while with the moment it ended; a register move
// asks the journal before every register (ratelimit.ts): a seat ended since the move began
// is not registered.
import { scoped } from "../shared/scope.ts";

/** How long an ended id is kept: longer than any register move (its deadline is a minute). */
const KEEP_MS = 10 * 60_000;

const J = scoped(() => ({ ended: new Map<string, number>() }));

/** The seat `id` ended now (standing_ended, a stop order): kept for the moves under way; the id back as a string. */
export function noteEndedSeat(raw: unknown): string {
  const id = typeof raw === "string" ? raw : "";
  if (!id) return id;
  const now = Date.now();
  for (const [k, at] of J.ended) if (now - at > KEEP_MS) J.ended.delete(k);
  J.ended.set(id, now);
  return id;
}

/** Whether the seat `id` ended at `since` or later; an unknown id (null) — no. */
export const endedSince = (id: string | null, since: number): boolean =>
  !!id && (J.ended.get(id) ?? -1) >= since;

// Doors of a session whose stop order this bridge heard and took for its own (stophold.ts
// heardStop, #7519) — by key: the id of a main seat may be unknown to the bridge (case #1046) —
// until the stop is given; they give nothing meanwhile (ordergate.ts giveOut). The main seat's
// stop marks the session itself (WHOLE): every door of it, one stood after the mark too.
const C = scoped(() => ({ cut: new Map<string, number>() }));
/** The session's own mark among the doors' keys: no door key is empty. */
export const WHOLE = "";

export function noteCut(keys: string[]): void {
  for (const key of keys) C.cut.set(key, Date.now());
}

export function liftCut(keys: string[]): void {
  for (const key of keys) C.cut.delete(key);
}

const marked = (key: string): boolean => Date.now() - (C.cut.get(key) ?? -KEEP_MS) < KEEP_MS;

/** The door `key` gives nothing: its or its session's stop is heard, not given yet; a mark past KEEP_MS is stale. */
export const isCut = (key: string): boolean => marked(key) || marked(WHOLE);
