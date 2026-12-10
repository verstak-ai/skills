// A provisional seat (#7972): the seat a plugin took for a root session by its project's cover
// before the agent's first turn (opencode/rootseat.ts) is the session's until the agent names
// its own. An explicit stand of the same session in the same graph on another name or role
// replaces it the way take=true does — the bridge releases it (releasePrior) and stands on the
// named one; a seat the agent took itself keeps the guard of one seat per bridge (#5164).
// The session's first write through the seat — a case move, a graph write — makes it the
// session's own as well (#8033): its cases and lead stay on it (#8592).
//
// Only a service call names a seat provisional: its id carries the service prefix the plugin
// alone sends (shared/serviceid.ts), so an agent's argument cannot fake it. Per session
// (shared/scope.ts): the daemon holds one per session.
import { createHash, randomBytes } from "node:crypto";
import { hostname } from "node:os";

import { STAND_MOVES, tool } from "../delivery/index.ts";
import { isAntigravityClient } from "../shared/clients.ts";
import { words } from "../shared/lang.ts";
import { sessionParentPid } from "../shared/scope.ts";
import { SERVICE_ID } from "../shared/serviceid.ts";
import type { SpawnedFor } from "../shared/spawned-for.ts";
import { readsOnly } from "../shared/toolreads.ts";
import { harnessName } from "./client.ts";
import {
  type HoldRecord,
  keyOf,
  readHoldRecord,
  sessionOfBridge,
  writeHoldRecord,
} from "./holdrecord.ts";
import { NAME_MAX } from "./names.ts";
import { ledIn } from "./standmoves.ts";
import { state } from "./transport.ts";
import type { JsonRpcMessage } from "./types.ts";

/** Fresh service seats have their own address even when two instances read an empty board.
 * Never race for host.repo (or host.repo.model) and rotate the neighbour's socket. */
export function name(base: string, id: string = randomBytes(6).toString("hex")): string {
  const suffix = `.root-${id}`;
  return (base || "root").slice(0, NAME_MAX - suffix.length).replace(/[.-]+$/, "") + suffix;
}

/** A derived name as stood: a provisional seat's fresh suffix, a launch's own one, an agy
 * session's own one. `pair` — the session's launch pair (spawned_for). */
export const derivedSeat = (derived: string, auto: boolean, pair?: SpawnedFor): string =>
  auto ? name(derived) : pair && derived ? launchSeatName(derived, pair) : agySeatName(derived);

/**
 * Runs of one role over one repo and model derive one host.repo.model (#12942): a dormant run in
 * another case held it, and a new run of the role got 409 spawned_for_held on every call. A
 * session raised for a launch takes its pair's own suffix — another call stands another seat;
 * the same call's continuation (the same pair) derives the same name and returns to its seat.
 */
export function launchSeatName(derived: string, pair: SpawnedFor): string {
  const id = createHash("sha256")
    .update(`${pair.room.toLowerCase()}|${pair.invite}`)
    .digest("hex")
    .slice(0, 12);
  const suffix = `.run-${id}`;
  return derived.slice(0, NAME_MAX - suffix.length).replace(/[.-]+$/, "") + suffix;
}

/**
 * Parallel Antigravity sessions over one repo derive one host.repo.model (#11593): a derived
 * name gets the same per-session suffix, its id the harness process that launched the session's
 * bridge — one for one session, the same across a bridge restart in it, another for a parallel one.
 */
export function agySeatName(derived: string): string {
  const ppid = sessionParentPid();
  if (!derived || !ppid || !isAntigravityClient(harnessName())) return derived;
  return name(
    derived,
    createHash("sha256").update(`${hostname()}|${ppid}`).digest("hex").slice(0, 12),
  );
}

/** The call takes a provisional seat: the service id and the plugin's flag together. */
export const takesProvisional = (msg: JsonRpcMessage): boolean =>
  msg.params?.arguments?.provisional === true &&
  typeof msg.id === "string" &&
  msg.id.startsWith(SERVICE_ID);

/** The seat this bridge leads in the graph is provisional and this call is not the seating's own. */
export function replacesProvisional(realm: string, own: boolean): boolean {
  const led = ledIn(realm);
  if (own || !led?.name) return false;
  const rec = readHoldRecord(keyOf(led.realm, led.karta, led.name), true);
  // The mark follows the hold record through return and daemon handover, not a name pattern.
  return rec?.provisional === true && !!sessionOfBridge() && rec.session === sessionOfBridge();
}

/** A stand succeeded: the seating's marks its seat; any other in the same graph unmarks it. */
export function noteStood(own: boolean, realm: string, karta: string, name: string): void {
  const key = keyOf(realm, karta, name);
  const rec = readHoldRecord(key, true);
  if (rec) writeHoldRecord(key, { ...rec, provisional: own });
}

const WRITES = new Set(["case", "update", "arrow", "batch", "delete_node"].map(tool));
const writes = (name: string, args: Record<string, unknown>): boolean =>
  (WRITES.has(name) || name.startsWith(tool("add_"))) && !readsOnly(name, args, true);

/** The agent's write the server accepted: a refusal (tool or JSON-RPC) and a help read are no work. */
export function adopts(msg: JsonRpcMessage, reply: JsonRpcMessage): boolean {
  const service = typeof msg.id === "string" && msg.id.startsWith(SERVICE_ID);
  if (service || reply.error || reply.result?.isError) return false;
  return writes(String(msg.params?.name ?? ""), msg.params?.arguments ?? {});
}

/** The session's main seat is still provisional. */
export function mainProvisional(): boolean {
  const s = state.standing;
  return (
    !!s?.name && readHoldRecord(keyOf(s.realm, String(s.karta), s.name), true)?.provisional === true
  );
}

/** A write went through the seat the call's graph is led by: the seat is no longer provisional. */
export function noteWork(msg: JsonRpcMessage, reply: JsonRpcMessage): void {
  if (!adopts(msg, reply)) return;
  const args = msg.params?.arguments ?? {};
  const led = args.realm == null ? state.standing : ledIn(String(args.realm));
  if (!led?.name) return;
  const karta = String(led.karta);
  if (readHoldRecord(keyOf(led.realm, karta, led.name), true)?.provisional === true)
    noteStood(false, led.realm, karta, led.name);
}

/** Returning from a still-live own bridge uses stand internally (#6702), not an agent's choice.
 * Its new socket has a new URL; restore the original own record's mark on that returned seat. */
export function restore(rec: HoldRecord): void {
  if (rec.provisional !== true || !rec.session || rec.session !== sessionOfBridge()) return;
  const led = ledIn(rec.realm);
  if (led?.name === rec.name && String(led.karta) === String(rec.karta))
    noteStood(true, led.realm, String(led.karta), rec.name);
}

/** The note of the released former seat: a provisional one is said to be replaced. */
export const releasedNote = (
  replaced: boolean,
  freed: { ok: boolean; note: string },
  prior: string,
) => (replaced && freed.ok ? words(STAND_MOVES).provisionalReplaced(prior) : freed.note);
