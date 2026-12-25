// The pulse of a lead's units (graph @nks/nks-dev, #14774, #14775): which of the units raised from
// its seat stand and need its hand — fell, asleep with nothing to wake them, never let go. The
// tact lays it in the daemon's memory for every lead whose session lives here; the session's next
// tool reply carries it (childrenpulse.ts). A fact of this machine: nothing is woken or ended here.
import type { PulseUnit } from "../delivery/index.ts";
import { bbBin } from "./orchestra-bb.ts";
import { atRest, childThreads } from "./orchestra-children-bb.ts";
import { seatsOf, threadHolds } from "./orchestra-children-seat.ts";
import { readHeld } from "./orchestra-held-share.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import type { Run } from "./orchestra-run-types.ts";
import { LIVE } from "./orchestra-runs.ts";
import { unresolvedLaunch } from "./orchestra-unclear.ts";
import { TAKE_MS } from "./orchestra-unlaunched.ts";

/** One unit that needs its lead's hand; `id` — its run's key or its thread. */
export type Unit = PulseUnit & { id: string };

/** A session that may lead: its bb thread and its seats' addresses. */
export type Lead = Pick<SeatHolder, "thread" | "addresses">;

const FELL_MS = 24 * 60 * 60_000;
/** A turn that has only just ended may yet be told on. */
const REST_MS = 60_000;

/** The lead whose call raised this run: its thread where known, else its seat's address. */
export const raisedBy = (r: Run, l: Lead): boolean =>
  r.bb_parent ? r.bb_parent === l.thread : !!r.author && !!l.addresses?.includes(r.author);

/** The run's end was none of ours or a person's: its turn failed, or its session cannot return. */
const fell = (r: Run, now: number): boolean =>
  (r.state === "ended" || r.state === "no_seat") &&
  !r.foreign_stop &&
  !!r.end &&
  ["client_exited", "session_lost"].includes(r.end.cause) &&
  now - Date.parse(r.end.at) < FELL_MS;

/** A later live or sleeping run of the same role in the same case carries the work. */
const followed = (r: Run, runs: Record<string, Run>): boolean =>
  Object.values(runs).some(
    (x) =>
      x !== r &&
      x.realm === r.realm &&
      x.room.toLowerCase() === r.room.toLowerCase() &&
      x.karta === r.karta &&
      Date.parse(x.at) > Date.parse(r.at) &&
      (LIVE.includes(x.state) || x.state === "dormant"),
  );

/** A live session of this daemon already holds the sleeping row's thread or its seat — a person's
 * word opened the thread (#14753): the row lags behind, the thread is not asleep. */
const inHand = (r: Run, holders: readonly SeatHolder[]): boolean =>
  holders.some(
    (h) =>
      (!!r.bb?.thread && h.thread === r.bb.thread) ||
      (!!r.standing_id && !!h.ids?.includes(r.standing_id)),
  );

async function runUnit(
  base: string,
  token: string,
  key: string,
  r: Run,
  runs: Record<string, Run>,
  holders: readonly SeatHolder[],
  now: number,
): Promise<Unit | null> {
  if (!r.standing_id && (unresolvedLaunch(r) || (r.relaunch && r.state === "preparing"))) {
    const taken = r.relaunch?.taken ?? r.at;
    const deadline = Date.parse(taken) + TAKE_MS;
    const retry = r.state === "preparing" && deadline > now;
    return {
      id: key,
      kind: retry ? "retry" : "unclear",
      room: r.room,
      invite: r.invite,
      since: taken,
      reason: r.why ?? "launch_unclear",
      ...(retry ? { until: new Date(deadline).toISOString() } : {}),
    };
  }
  const down = fell(r, now) && !followed(r, runs);
  if (!down && r.state !== "dormant") return null;
  if (!down && inHand(r, holders)) return null;
  const held = await readHeld(base, token, r, now);
  if (!held?.key || (!down && held.waits)) return null;
  // Its own dispatched cases stand open: their entries wake it (orchestra-child-cases.ts).
  if (!down && Object.keys(r.dormant?.children ?? {}).length) return null;
  return {
    kind: down ? "fell" : "asleep",
    id: key,
    ...(r.bb?.thread ? { thread: r.bb.thread } : {}),
    ...(r.bb_title ? { title: r.bb_title } : {}),
    karta: r.karta,
    room: r.room,
    key: held.key,
    since: (down ? r.end?.at : r.dormant?.since) ?? r.at,
  };
}

/** What each lead's units need now; by the lead's thread, else by its seat's address. */
const pulses = new Map<string, Unit[]>();
const keysOf = (l: Lead): string[] => (l.thread ? [l.thread] : (l.addresses ?? []));

export const pulseOf = (l: Lead): Unit[] =>
  keysOf(l)
    .map((k) => pulses.get(k))
    .find((u) => u) ?? [];

/** Every lead's pulse, for the orchestrator's status. */
export const pulsesNow = (): [string, Unit[]][] => [...pulses].filter(([, u]) => u.length);

/** One tact's pulse of every lead whose session lives in this daemon (`holders`); `realms` — the
 * graphs this tact read. An unread bb keeps what the last tact knew of it. */
export async function stepChildren(
  authDir: string,
  base: string,
  token: string,
  runs: Record<string, Run>,
  holders: readonly SeatHolder[],
  realms: readonly string[],
  now = Date.now(),
): Promise<void> {
  const read = new Map<Run, Unit | null>();
  const loose = await looseUnits(authDir, base, token, runs, holders, now);
  const taken = new Map<string, Unit[]>();
  for (const l of holders) {
    const units = new Map<string, Unit>();
    for (const [key, r] of Object.entries(runs)) {
      if (!realms.includes(r.realm) || !raisedBy(r, l)) continue;
      if (!read.has(r)) read.set(r, await runUnit(base, token, key, r, runs, holders, now));
      const u = read.get(r);
      if (u) units.set(u.id, u);
    }
    const past = loose
      ? (loose.get(l.thread ?? "") ?? [])
      : pulseOf(l).filter((u) => u.kind === "unreleased");
    for (const u of past) units.set(u.id, u);
    // Several sessions of one thread are one lead.
    for (const k of keysOf(l)) {
      const all = new Map([...(taken.get(k) ?? []).map((u) => [u.id, u] as const), ...units]);
      taken.set(k, [...all.values()]);
    }
  }
  pulses.clear();
  for (const [k, units] of taken) pulses.set(k, units);
}

/** The threads raised past a role's call and not let go, by their lead's thread; null — bb was not
 * read. Only named: a person may have opened one, and its end is its lead's (#14671, #14896). */
async function looseUnits(
  authDir: string,
  base: string,
  token: string,
  runs: Record<string, Run>,
  holders: readonly SeatHolder[],
  now: number,
): Promise<Map<string, Unit[]> | null> {
  const known = new Set(Object.values(runs).flatMap((r) => (r.bb?.thread ? [r.bb.thread] : [])));
  const parents = new Set(holders.flatMap((h) => (h.thread ? [h.thread] : [])));
  const bin = parents.size ? bbBin(binOf(runs)) : null;
  const out = new Map<string, Unit[]>();
  if (!bin) return out;
  const listed = await childThreads(bin, parents);
  if (!listed) return null;
  const children = listed.filter((c) => !known.has(c.id));
  const works = new Set(holders.flatMap((h) => (h.works && h.thread ? [h.thread] : [])));
  const seats = seatsOf(authDir, holders, new Set(children.map((c) => c.id)), now);
  for (const c of children) {
    if (!atRest(c) || works.has(c.id) || now - Date.parse(c.since) < REST_MS) continue;
    if (await threadHolds(base, token, seats, c.id)) continue;
    const unit: Unit = {
      kind: "unreleased",
      id: c.id,
      thread: c.id,
      title: c.title,
      since: c.since,
    };
    out.set(c.parent, [...(out.get(c.parent) ?? []), unit]);
  }
  return out;
}

/** The bb this machine's launches ran by, where a description named one. */
export const binOf = (runs: Record<string, Run>): string | undefined =>
  Object.values(runs)
    .filter((r) => r.bb?.bin)
    .at(-1)?.bb?.bin;
