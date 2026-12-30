// Memory of delivered standing frames — ids the doer was already woken on, in a file
// beside the standing key (standings.ts). Written by whoever HANDED the frame out (a
// write to a local socket is not delivery); read by all (graph @nks/nks-dev, nodes
// #4469, #4881). The file outlives the bridge (#5831); sweep.ts removes stale files.
// Writers: the Monitor watchdog on printing, the exit watchdog on exiting on it, the bridge
// on notifying pi or OpenCode; the bridge reads it to spot platform repeats.
import { appendFileSync, readFileSync, renameSync, writeFileSync } from "node:fs";

import { addressedToMine } from "./addressed.ts";
import { type Frame } from "./channel.ts";
import { graphFolds, isGraphInbox } from "./graph-inbox.ts";
/**
 * How many marks the memory keeps: a day of a seat's traffic plus the whole queue the
 * platform resends after reconnecting (#5831, #5828). A mark is one appended line; the
 * file is rewritten to its tail once per SEEN_SLACK new marks.
 */
import { caseAddress, deliveryKey, positiveSeq, publicRealm } from "./public-address.ts";
export const SEEN_KEEP = 5000;
export const SEEN_SLACK = 1000;

// Internal delivery metadata, never read from a server frame's arbitrary fields.
const graphMarks = new WeakMap<Frame, string[]>();

/** Bind only our ChannelEvent.marks to its carrier; this is not a seen receipt. */
export function carryGraphMarks(frame: Frame | null | undefined, keys?: readonly string[]): void {
  if (!frame || !isGraphInbox(frame) || !keys?.length) return;
  const all = [...new Set([...(graphMarks.get(frame) ?? []), ...keys])];
  graphMarks.set(frame, all.slice(-SEEN_KEEP));
}

const evOf = (v: unknown): string =>
  typeof v === "number" || (typeof v === "string" && v) ? `ev:${v}` : "";

/**
 * Graph event mark in the delivered memory: `ev:<event_id>`; "" — no event. Two frames
 * carry an event: via=graph with event_id in an object body (role inbox) and via=room
 * with event_id on the envelope (graph @nks/nks-dev, node #6563). One event goes to
 * every seat of the role, each copy with its own frame id (#5829). A doer's word that
 * happens to hold such JSON is never an event.
 */
export function eventKeyOf(frame: Frame | null | undefined): string {
  const via = frame?.provenance?.via;
  const realm = via === "room" ? objOf(frame?.room).realm : frame?.realm;
  const event = (v: unknown) => (publicRealm(realm) && positiveSeq(v) ? evOf(`${realm}|${v}`) : "");
  if (via === "room") return event(frame?.event_id);
  if (via !== "graph") return "";
  const body = frame?.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) return "";
  return event((body as Record<string, unknown>).event_id);
}

/**
 * Case record mark by graph, case, entry and transition, the same
 * on every copy of one record (graph @nks/nks-dev, node #11359). "" for a frame outside a case
 * or without a case address, a frame with event_id (its event is its key), a server card repeat
 * (repeat: true stays intentional) and a two-phase body.
 */
export function recordKeyOf(frame: Frame | null | undefined): string {
  if (!frame || frame.type !== "message" || frame.repeat === true || eventKeyOf(frame)) return "";
  const f = frame as Record<string, unknown>;
  const room = caseAddress(f.room);
  const line = objOf(f.line);
  const entry = idOf(f.entry_id ?? line.entry_id);
  return room && entry && line.kind !== "body"
    ? `rec:${room}|${entry}|${idOf(line.kind ?? f.event_kind)}`
    : "";
}

const objOf = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};
const idOf = (v: unknown): string =>
  typeof v === "number" || (typeof v === "string" && v) ? String(v) : "";

// One event enters the turn once, as text or as a count (graph @nks/nks-dev, nodes
// #5842, #6563, #6574). The rule is the two functions below and only they:
// deliveryKeys — what delivery marks, eventIn — whether a mark already quenches a copy.
// Whoever puts the frame into the turn writes the marks at that moment; counting checks eventIn.

/** Mark reader: the delivered memory, own or with a batch's local marks on top. */
export type Marks = (key: string) => boolean;

/**
 * A copy delivered AS TEXT: everything but a case record not addressed to the seat,
 * which enters as a count (#6574).
 */
const asText = (frame: Frame): boolean => addressedToMine(frame);

/**
 * Delivery marks of a frame: the id and, for a graph event entered as text, the event:
 * `ev:` live, `evs:` stale (a batch does not wake, a live copy may, #5842). `named` —
 * a text copy only counted beyond those shown (#5831): `cev:`/`cevs:`. A copy entered
 * as a count marks only its id.
 */
export function deliveryKeys(frame: Frame | null | undefined, named = false): string[] {
  const id = deliveryKey(frame);
  const ev = frame && asText(frame) ? eventKeyOf(frame) : "";
  const mark = ev && frame?.stale === true ? `evs:${ev.slice(3)}` : ev;
  const retired = (frame && !named && asText(frame) ? (graphMarks.get(frame) ?? []) : []).map(
    (k) => (frame?.stale === true && k.startsWith("ev:") ? `evs:${k.slice(3)}` : k),
  );
  const rec = recordKeyOf(frame);
  return [...new Set([...retired, id, mark && (named ? `c${mark}` : mark), rec].filter(Boolean))];
}

/**
 * This copy's event is already in the turn — neither offer nor count it. Any copy is
 * quenched by the event text (`ev:`); a counted or stale copy also by stale text
 * (`evs:`); a text copy also by a counted copy (`cev:`, stale also `cevs:`). Stale text
 * does not quench a live text copy: it wakes (graph @nks/nks-dev, node #5842).
 */
export function eventIn(frame: Frame | null | undefined, has: Marks): boolean {
  if (frame && !asText(frame) && recordIn(frame, has)) return true;
  const ev = frame ? eventKeyOf(frame) : "";
  if (!ev || !frame) return false;
  const n = ev.slice(3);
  const stale = frame.stale === true;
  const keys = !asText(frame)
    ? [ev, `evs:${n}`]
    : stale
      ? [ev, `evs:${n}`, `cev:${n}`, `cevs:${n}`]
      : [ev, `cev:${n}`];
  return keys.some(has);
}

/** A counted copy of a record already in the turn (recordKeyOf); a text copy still wakes. */
const recordIn = (frame: Frame, has: Marks): boolean => {
  const rec = recordKeyOf(frame);
  return !!rec && has(rec);
};

/**
 * Attention tact frame (graph @nks/nks-dev, node #6169): provenance.wake="look_up" —
 * the api steward's word, not observed on the wire.
 */
export const isTact = (frame: Frame | null | undefined): boolean =>
  frame?.provenance?.wake === "look_up";

/**
 * Life check frame (case #1046): provenance.wake="life_check" — the platform's warning that
 * the seat will be put out without the agent's action, one frame per warning (api 0.130.0,
 * not observed on the wire). Not a tact: it is never folded, batched or held, and goes alone.
 */
export const isLifeCheck = (frame: Frame | null | undefined): boolean =>
  frame?.provenance?.wake === "life_check";

/**
 * Tact folding (#6569): of the tacts in `all` only the last enters the turn; earlier ones
 * are marked delivered with it. While the turn is busy a tact waits and a newer one
 * replaces it (`onlyTacts`).
 */
export function foldedTacts(all: readonly (Frame | null | undefined)[]): Set<Frame> {
  const tacts = all.filter((f): f is Frame => isTact(f));
  const last = tacts.reduce<Frame | null>((a, f) => (a && tactAt([a]) > tactAt([f]) ? a : f), null);
  return new Set(tacts.filter((f) => f !== last));
}

/**
 * When the platform took the freshest tact among `frames` (received_at; "" — unknown):
 * latest by this, not by arrival — a stale batch arrives after a live tact.
 */
export const tactAt = (frames: readonly Frame[] | undefined): string =>
  (frames ?? [])
    .filter(isTact)
    .map((f) => (typeof f.received_at === "string" ? f.received_at : ""))
    .reduce((a, b) => (b > a ? b : a), "");

/** A batch of tacts only — a busy turn holds it until its end (#6569). */
export const onlyTacts = (frames: readonly Frame[] | undefined): boolean =>
  !!frames?.length && frames.every(isTact);

/** Whether this is the same event copy by delivery kind — text or count (fanout.ts). */
export const sameCopy = (a: Frame | null | undefined, b: Frame): boolean =>
  !!a && eventKeyOf(a) === eventKeyOf(b) && asText(a) === asText(b);

/**
 * A batch showing the first `keep` frames (`Infinity` — all): a copy whose event is in
 * the turn (`has`) or enters as text in this batch is dropped, as is a tact followed by
 * a newer one (`foldedTacts`); the next frame takes its slot. `kept` — frames delivered as
 * text or count, once each; `keys` — delivery marks of the whole batch, dropped included,
 * written by whoever puts the batch into the turn.
 */
export function splitBatch(
  all: readonly Frame[],
  keep: number,
  has: Marks,
): { shown: Frame[]; kept: Frame[]; keys: string[] } {
  const folded = foldedTacts(all);
  for (const { latest, superseded } of graphFolds(all)) {
    for (const frame of superseded) {
      folded.add(frame);
      carryGraphMarks(latest, [...deliveryKeys(frame), eventKeyOf(frame)].filter(Boolean));
    }
  }
  let kept = all.filter((f) => !folded.has(f) && !eventIn(f, has));
  for (;;) {
    const shown = new Set(kept.slice(0, keep));
    const marks = new Set<string>();
    const local: Marks = (k) => marks.has(k) || has(k);
    // One record once: a counted copy goes when the batch has its text or an earlier count.
    for (const f of kept) if (asText(f) && recordKeyOf(f)) marks.add(recordKeyOf(f));
    const counted = new Set<string>();
    const texts = kept.filter((f) => {
      if (!asText(f)) {
        const rec = recordKeyOf(f);
        if (rec && (counted.has(rec) || local(rec))) return false;
        if (rec) counted.add(rec);
        return true;
      }
      if (eventIn(f, local)) return false; // the event's text is already above in this batch
      for (const k of deliveryKeys(f, !shown.has(f))) marks.add(k);
      return true;
    });
    const next = texts.filter((f) => asText(f) || !eventIn(f, local));
    if (next.length < kept.length) {
      kept = next;
      continue;
    }
    const on = new Set(next.slice(0, keep));
    return {
      shown: next.slice(0, keep),
      kept: next,
      keys: all.flatMap((f) => deliveryKeys(f, !on.has(f))),
    };
  }
}

export function seenIds(seenPath: string): Set<string> {
  try {
    return new Set(readFileSync(seenPath, "utf8").split("\n").filter(Boolean));
  } catch {
    return new Set();
  }
}

export function noteSeen(seenPath: string, id: string, seen: Set<string>): void {
  if (seen.has(id)) return;
  seen.add(id);
  try {
    appendFileSync(seenPath, id + "\n");
    if (seen.size > SEEN_KEEP + SEEN_SLACK) compact(seenPath, seen);
  } catch {
    /* memory is best effort: a lost note costs one extra wake, never a lost one */
  }
}

/** A retirement obligation is removed only after its marks reached disk. */
export function noteSeenStrict(seenPath: string, id: string, seen: Set<string>): void {
  if (seen.has(id)) return;
  appendFileSync(seenPath, id + "\n");
  seen.add(id);
  if (seen.size > SEEN_KEEP + SEEN_SLACK) compact(seenPath, seen);
}

/**
 * Trim the memory to a tail of SEEN_KEEP marks, oldest first. The tail merges with the
 * file, which holds other writers' marks (dropping them would wake on delivered frames
 * again); freshness is append order, and an own mark
 * no longer in the file counts as older than everything in it.
 */
function compact(seenPath: string, seen: Set<string>): void {
  const file = [...seenIds(seenPath)];
  const inFile = new Set(file);
  const tail = [...[...seen].filter((x) => !inFile.has(x)), ...file].slice(-SEEN_KEEP);
  // Temp file and rename: a reader never sees an empty file mid-trim.
  const tmp = `${seenPath}.${process.pid}.tmp`;
  writeFileSync(tmp, tail.join("\n") + "\n");
  renameSync(tmp, seenPath);
  seen.clear();
  for (const x of tail) seen.add(x);
}
