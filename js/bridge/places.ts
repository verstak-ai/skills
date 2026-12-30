// Channel seats in other graphs (graph nks-dev: #5838, answering #5837): one
// service socket (hold.ts); here the seats beside the one it was taken for —
// each with its own door, hold record and re-register line (standing.ts).
// register on the same channel in another graph adds a seat; hello lists them all;
// a write is signed by the seat of its own graph.
import { LOGGERS, PLACES } from "../delivery/index.ts";
import { type Frame } from "../shared/channel.ts";
import { words } from "../shared/lang.ts";
import { addressed, caseAddress, seatKey, standingKey } from "../shared/public-address.ts";
import { runIn, type Scope, scoped } from "../shared/scope.ts";
import { ownPidAlive } from "../shared/seam-entrance.ts";
import type { SpawnedFor } from "../shared/spawned-for.ts";
import { seatHeld, seatLeft } from "./bbcaller.ts";
import { ownThread } from "./bbrun.ts";
import { attachBbWake, detachBbWake } from "./bbwake.ts";
import { bridgeBorn } from "./bridge-births.ts";
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";
import { type ChannelEvent, Door, type DoorHooks } from "./door.ts";
import { endedSince } from "./endedseats.ts";
import { harnessWorks } from "./harnessworks.ts";
import {
  dropHoldRecord,
  formerKeysOf,
  type HoldRecord,
  keyOf,
  readHoldRecord,
  writeHoldRecord,
} from "./holdrecord.ts";
import { H, handoverReason } from "./holdstate.ts";
import { normKarta, normName } from "./names.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import { sameRealm } from "./realms.ts";
import { noteServerSecretary } from "./secretary-seat.ts";
import { standingLog } from "./store.ts";
import { emit } from "./streams.ts";
import { type Standing, state } from "./transport.ts";

export interface Place {
  standing: Standing;
  door: Door;
}

/** Channel addresses, written into each seat's hold record. */
export interface Channel {
  url: string;
  statusUrl: string | null;
  cwd?: string | null;
}

const extras = scoped(() => new Map<string, Place>()); // seat key → seat with its door (per session)

export const keyOfPlace = (s: Standing): string => keyOf(s.realm, s.karta, s.name ?? "");
export const extraPlaces = (): Place[] => [...extras.values()];
/** The seats beside to register in a move, each with its id as its door holds it now (ratelimit.ts). */
export const besideSeats = (): { place: Standing; id: string | null }[] =>
  state.places.map((place) => ({ place, id: heldIdOf(place) }));

/** The names of the seats this session stands: the main one and those beside. */
const standingNames = (): string[] =>
  [state.standing, ...extraPlaces().map((x) => x.standing)].flatMap((s) =>
    s ? [s.name ?? `${s.realm}#${s.karta}`] : [],
  );

/** The ids of those seats as their doors hold them; null — a seat standing whose id is not known. */
const standingIds = (): (string | null)[] => [
  ...(state.standing ? [H.door?.standingId ?? null] : []),
  ...extraPlaces().map((x) => x.door.standingId ?? null),
];

/** The addresses of those seats, as a call's author names them; one not known yet is left out. */
export const standingAddresses = (): string[] =>
  [state.standing ? H.door?.address : null, ...extraPlaces().map((x) => x.door.address)].filter(
    (a): a is string => !!a,
  );

/** The graphs of the seats, in the order of their ids. */
const ownRealms = (): string[] =>
  [state.standing, ...extraPlaces().map((x) => x.standing)].flatMap((s) => (s ? [s.realm] : []));

/** Whose session it is for a raise it calls (orchestra-bb-parents.ts). */
const callerFields = (): Pick<SeatHolder, "addresses" | "realms" | "thread" | "works"> => ({
  addresses: standingAddresses(),
  realms: ownRealms(),
  thread: ownThread(),
  works: CFG.satellite || harnessWorks(),
});

/** The daemon's sessions whose thin bridge lives and stands a seat, by the bridge's pid: a
 * launch's terminal whose client stands here is not reaped (orchestra-reap-held.ts). */
export function seatHolders(
  sessions: Map<string, { scope: Scope | null }>,
  pids: Map<string, number>,
  attached: Set<string>,
): SeatHolder[] {
  const out: SeatHolder[] = [];
  for (const [id, s] of sessions) {
    const pid = pids.get(id);
    if (!pid || (!attached.has(id) && !ownPidAlive(pid))) continue;
    const seats = s.scope ? runIn(s.scope, standingNames) : standingNames();
    const ids = s.scope ? runIn(s.scope, standingIds) : standingIds();
    const born = bridgeBorn(pids, id, pid, attached.has(id));
    const caller = s.scope ? runIn(s.scope, callerFields) : callerFields();
    if (seats.length) out.push({ pid, ...(born ? { born } : {}), seats, ids, ...caller });
  }
  return out;
}

/** The id of exactly this seat (graph, role, name) as the bridge holds it — main or beside; null — not held or not known. */
export function heldIdOf(s: Standing): string | null {
  const key = keyOfPlace(s);
  const beside = extras.get(key);
  if (beside) return beside.door.standingId;
  return state.standing && keyOfPlace(state.standing) === key ? (H.door?.standingId ?? null) : null;
}

/** The channel seat in this graph (surely the same graph), if the bridge holds it. */
export const extraIn = (realm: unknown): Place | undefined =>
  extraPlaces().find((p) => sameRealm(p.standing.realm, realm));

/** The seat with exactly these three names among seats of other graphs. */
export function extraOf(realm: unknown, karta: unknown, name: unknown): Place | undefined {
  const p = extraIn(realm);
  return p &&
    String(p.standing.karta) === normKarta(karta) &&
    (p.standing.name ?? "") === normName(name)
    ? p
    : undefined;
}

/** Remember a seat of another graph for re-registering — one per graph. */
export function rememberPlace(s: Standing): void {
  state.places = state.places.filter((p) => !sameRealm(p.realm, s.realm));
  state.places.push(s);
}

function writeRecord(
  p: Place,
  ch: Channel,
  status?: string,
  binding?: HoldRecord["binding"],
  spawnedFor?: SpawnedFor,
): void {
  const s = p.standing;
  const prev = readHoldRecord(p.door.key);
  writeHoldRecord(p.door.key, {
    realm: s.realm,
    karta: s.karta,
    name: s.name ?? "",
    url: ch.url,
    statusUrl: ch.statusUrl,
    status: status ?? prev?.status,
    cwd: ch.cwd ?? prev?.cwd,
    client: harnessName(),
    key: p.door.key,
    ...(binding ? { binding } : {}),
    ...(spawnedFor ? { spawned_for: spawnedFor } : {}),
  });
}

/**
 * A beside seat's address from the main seat's handle (one channel, same handle) — marked
 * derived. A bare main address (an account without a handle, #11011) gives a bare one.
 */
function deriveAddress(p: Place, primaryAddress: string | null | undefined): void {
  if (!primaryAddress || !p.standing.name) return;
  const handle = primaryAddress.match(/^(.*):/)?.[1];
  if (!handle && primaryAddress.startsWith("@")) return;
  p.door.address = handle ? `${handle}:${p.standing.name}` : p.standing.name;
  p.door.addressDerived = true;
}

/**
 * Put a beside seat on the bridge's channel: its own door and hold record. Returns the key.
 * `primaryAddress` gives the beside seat's @handle:name; without it, hello names it later.
 */
export function addExtra(
  s: Standing,
  ch: Channel,
  hooks: DoorHooks,
  primaryAddress: string | null = null,
  binding?: HoldRecord["binding"],
  spawnedFor?: SpawnedFor,
): string {
  const key = keyOfPlace(s);
  const have = extras.get(key);
  if (have) {
    if (binding && !readHoldRecord(key, true)?.binding)
      writeRecord(have, ch, undefined, binding, spawnedFor);
    return key;
  }
  // Another seat of the same graph replaces the old one: one seat per graph is already checked.
  for (const p of extraPlaces())
    if (sameRealm(p.standing.realm, s.realm))
      dropExtra(p.door.key, words(PLACES).anotherSeat(), true);
  const door = new Door(key, hooks);
  const place = { standing: s, door };
  deriveAddress(place, primaryAddress);
  door.open();
  attachBbWake(door);
  extras.set(key, place);
  writeRecord(place, ch, undefined, binding, spawnedFor);
  standingLog(`held ${key} beside the channel`);
  const seat = { realm: s.realm, karta: String(s.karta), name: s.name ?? "" };
  // A thin bridge of an earlier build knows the seat by its earlier key: its loss is lifted by it.
  for (const k of [key, ...formerKeysOf(key)]) besideWord({ kind: "beside", key: k, place: seat });
  return key;
}

// beside/beside-gone let the thin bridge know the session's seats (lostplaces.ts);
// not held/released: those are about the main seat, which the OpenCode plugin reads.
const besideWord = (data: ChannelEvent): void =>
  emit({
    jsonrpc: "2.0",
    method: "notifications/message",
    params: { level: "info", logger: LOGGERS.channel, data },
  });

/** The channel changed addresses (reopened by the same seat): beside records follow it. */
export function repointExtras(ch: Channel): void {
  for (const p of extraPlaces()) writeRecord(p, ch);
}

/** Busyness accepted by the board for a beside seat — into its hold record. */
export function rememberExtraStatus(key: string, ch: Channel, text: string): void {
  const p = extras.get(key);
  if (p) writeRecord(p, ch, text || "");
}

/**
 * Release a beside seat; `forget` drops its record and re-register line. `as` "own" — the
 * session's own close or revoke: the watchdog hears released with own and quits calmly (#6638);
 * "beside" — another took the seat off (#7504): released with beside, the watchdog falls silent.
 */
export function dropExtra(
  key: string,
  reason: string,
  forget: boolean,
  as?: "own" | "beside",
  ended = false,
): void {
  const p = extras.get(key);
  if (!p) return;
  extras.delete(key);
  seatLeft(p.door.address);
  const former = formerKeysOf(key); // read before the record may go
  // Handed to the successor with the main seat (#7602): its record stays, its watchdog waits.
  const handover = !forget && !as ? handoverReason() : null;
  if (handover) {
    p.door.broadcast({ kind: "handover", key, text: handover });
    detachBbWake(p.door);
    p.door.handedOver = true; // what the gate holds for it goes to the successor (ordergate.ts spillHeld)
    p.door.close();
    return standingLog(`handed over ${key} beside the channel: ${handover}`);
  }
  if (as === "own") {
    // The agent's session ended (the end gate, #11359): what waited goes to no one, the word
    // says so to every watchdog of the seat; otherwise the last batch leaves first.
    if (ended) p.door.dropBatches();
    else p.door.flushBatches();
    p.door.broadcast({ kind: "released", key, text: reason, own: true, ...(ended && { ended }) });
  } else if (as === "beside")
    p.door.broadcast({ kind: "released", key, text: reason, beside: true });
  detachBbWake(p.door);
  p.door.close();
  if (forget) {
    if (p.door.standingId) H.holder?.seat(p.door.standingId, null); // the next hello may lack it
    dropHoldRecord(key);
    state.places = state.places.filter((s) => keyOfPlace(s) !== key);
  }
  standingLog(`released ${key}: ${reason}${forget ? " (record dropped)" : ""}`);
  // A daemon change drops seats not by the agent's word: the thin bridge must remember them.
  if (!handoverReason())
    for (const k of [key, ...former]) besideWord({ kind: "beside-gone", key: k, text: reason });
}

export function dropAllExtras(reason: string, forget: boolean, own = false, ended = false): void {
  for (const k of [...extras.keys()])
    dropExtra(k, reason, forget, own || ended ? "own" : undefined, ended);
  if (forget) state.places = [];
}

const nameOfAddress = (a: unknown): string => (typeof a === "string" ? a.replace(/^.*:/, "") : "");
const all = (primary: Place | null): Place[] => [...(primary ? [primary] : []), ...extraPlaces()];

/**
 * hello lists the channel's seats {realm, standing, standing_id, karta_seq}: each
 * recognized one gives its door the id; a seat's rN or slug graph learns its canonical form
 * when name and role match exactly one hello seat.
 */
export function learnFromHello(hello: Frame | null, primary: Place | null): void {
  const listed = Array.isArray(hello?.standings) ? hello.standings : [];
  H.channelSeq = hello?.channel_seq ?? null;
  for (const p of all(primary)) {
    const same = listed.filter(
      (e) =>
        (p.door.standingId
          ? standingKey(e.realm, e.standing_seq) === p.door.standingId
          : nameOfAddress(e.standing) === (p.standing.name ?? "")) &&
        (e.karta_seq == null || String(e.karta_seq) === String(p.standing.karta)),
    );
    const mine = same.filter((e) => sameRealm(e.realm, p.standing.realm));
    const e = mine.length === 1 ? mine[0] : null;
    if (!e) continue;
    const id = standingKey(e.realm, e.standing_seq);
    if (id && (!p.door.standingId || p.door.standingId === id)) p.door.standingId = id;
    p.door.holderGen = e.holder_gen;
    if (typeof e.standing === "string" && e.standing) {
      p.door.address = e.standing;
      p.door.addressDerived = false;
    }
    noteServerSecretary(p.standing, seatKey(e.secretary) || null, true);
  }
  for (const p of all(primary)) seatHeld(p.door.address); // whose calls they are (#14523)
}

/** Seats a frame is addressed to (by id when known, else by its address, learning the id); null — no address. */
function fitsOf(frame: Frame, places: Place[]): Place[] | null {
  const id = typeof frame.to_standing_id === "string" ? frame.to_standing_id : "";
  const byId = id ? places.find((p) => p.door.standingId === id) : undefined;
  if (frame.type === "message") {
    if (!addressed(frame, true) || seatKey(frame.to) !== id) return [];
    return byId ? [byId] : [];
  }
  if (byId) return [byId];
  const to = nameOfAddress(frame.to_standing);
  if (!id && !to && frame.realm == null && frame.karta_seq == null) return null;
  const fits = places.filter(
    (p) =>
      (frame.realm == null || sameRealm(frame.realm, p.standing.realm)) &&
      (!to || to === (p.standing.name ?? "")) &&
      (frame.karta_seq == null || String(frame.karta_seq) === String(p.standing.karta)),
  );
  if (fits.length === 1 && id && !fits[0].door.standingId) fits[0].door.standingId = id;
  return fits;
}

/**
 * A daemon-change spool frame addressed to a seat the bridge does not hold (#6586):
 * the seat key from re-register, else the frame's address. Null — a held seat's or no address.
 */
export function strayOf(frame: Frame | null, primary: Place): string | null {
  if (frame?.type !== "message" || fitsOf(frame, all(primary))?.length !== 0) return null;
  const back = state.places.find((s) => frame.realm != null && sameRealm(s.realm, frame.realm));
  return back
    ? keyOfPlace(back)
    : `${String(frame.to_standing ?? "—")}, ${words(PLACES).graph()} ${String(frame.realm ?? "—")}`;
}

/**
 * Whose door a frame is (#5838): by id, else by graph, address and role naming exactly
 * one seat. No address — the main seat; several or none — the main seat with a word, not silently.
 * Addressed to a seat that ended (its stop order heard, standing_ended — endedseats.ts) — no door:
 * to no one, never to the main seat instead (#7519).
 */
export function routeFrame(
  frame: Frame | null,
  primary: Place,
): { door: Door | null; note?: string } {
  const to = typeof frame?.to_standing_id === "string" ? frame.to_standing_id : "";
  if (to && to !== primary.door.standingId && endedSince(to, 0)) {
    standingLog(`frame ${String(frame?.id ?? "?")} for ended seat ${to} not given`);
    return { door: null };
  }
  if (!frame || (!extras.size && frame.type !== "message")) return { door: primary.door };
  const fits = fitsOf(frame, all(primary));
  if (!fits) return { door: primary.door };
  if (fits.length === 1) return { door: fits[0].door };
  const id = typeof frame.to_standing_id === "string" ? frame.to_standing_id : "";
  if (frame.type === "message") {
    const room = caseAddress(frame.room).replace("|", " №");
    const from = String(frame.provenance?.from_standing ?? "");
    const whom = `${id || "—"}${frame.to_standing ? ` (${frame.to_standing})` : ""}`;
    return { door: null, note: words(PLACES).unheld(from, room, whom, JSON.stringify(frame)) };
  }
  return {
    door: primary.door,
    note: words(PLACES).unmatched(
      String(frame.id ?? "?"),
      id || "—",
      frame.to_standing ?? "—",
      frame.realm ?? "—",
      fits.length > 0,
      primary.door.key,
    ),
  };
}
