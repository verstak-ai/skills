// Seat fields named on every take and register (graph nks-dev: #5174, #6226): model —
// the agent's model without the vendor prefix; attrs — the build marker {name, version,
// stamp}, the installed skill set by the same triple, the harness and the host version, and
// what a stop order for the seat does (stop: {effect, ack}).
// attrs are replaced whole by the server, so the bridge always sends its full set:
// a partial write would erase its own build marker.
import { hostname } from "node:os";

import { BRIDGE_NAME, SERVER_LOCALE } from "../delivery/index.ts";
import { lang } from "../shared/lang.ts";
import { seatArgs } from "../shared/public-address.ts";
import { scoped } from "../shared/scope.ts";
import { VERSION } from "../shared/version.ts";
import { ownThread } from "./bbrun.ts";
import { BUILD } from "./build.ts";
import { harnessName, harnessVersion } from "./client.ts";
import { CFG } from "./config.ts";
import { seatField } from "./fields.ts";
import { H } from "./holdstate.ts";
import { normKarta, normName } from "./names.ts";
import { autoPermitted } from "./orchestra-auto.ts";
import { orchestraAdmitted, readOrchestraFlag } from "./orchestra-flag.ts";
import { confirmsHalts } from "./orderhalt.ts";
import { markFor, trackedFor } from "./personmark.ts";
import { extraIn } from "./places.ts";
import { otherRealm } from "./realms.ts";
import { secretaryFor } from "./secretary-seat.ts";
import { installedSkills } from "./skillwatch.ts";
import { log } from "./streams.ts";
import { state } from "./transport.ts";

// Per session (shared/scope.ts): the machine daemon holds seats of different sessions.
const P = scoped(() => ({
  model: "",
  /** Session usage (usage.ts, #6271): the last snapshot rides in every register. */
  usage: null as object | null,
  satelliteOf: "",
  satelliteOfId: "",
  localeWarned: false,
}));
// The agent's own attrs, per the seat they were named for: they ride in its repeated
// registers and never move to another seat.
const extras = scoped(() => new Map<string, Record<string, unknown>>());
type Place = { realm?: unknown; karta?: unknown; name?: unknown };
// Normalized like the binding: #931 and 931 alike, the name trimmed.
const placeKey = (p: Place): string =>
  `${String(p.realm ?? "")}|${normKarta(p.karta)}|${normName(p.name)}`;

export function rememberUsage(u: object): void {
  P.usage = u;
}

/** Read-only snapshot fields; inspecting a place never checks the installed set. */
export function observedPlaceAttrs(): { usage: object | null; satellite_of: string } {
  return { usage: P.usage, satellite_of: P.satelliteOf };
}

/**
 * The caller's seat of a satellite bridge (satellite.ts): the address rides in attrs,
 * the id in the satellite_of field of connect, mint and register (#6064); never outside satellite mode.
 */
export function noteSatelliteOf(address: string, id: string | null): void {
  P.satelliteOf = address;
  P.satelliteOfId = CFG.satellite && id ? id : "";
}

export function satelliteParent() {
  return CFG.satellite && P.satelliteOf
    ? { address: P.satelliteOf, id: P.satelliteOfId }
    : undefined;
}

/** Old pause records leave the caller unknown (#15127). */
export function restoreSatelliteParent(parent: ReturnType<typeof satelliteParent>): void {
  if (!CFG.satellite) return;
  // An earlier build kept the caller by the database's own id: it is never sent (#8930).
  if (typeof parent?.address === "string" && typeof parent.id === "string")
    noteSatelliteOf(parent.address, /^r\d+\/s\d+$/.test(parent.id) ? parent.id : null);
  else noteSatelliteOf("", null);
}

/** A model name as the seat carries it: without the vendor prefix; "" — none. */
export const seatModelOf = (m: unknown): string =>
  typeof m === "string" && m.trim() ? m.trim().replace(/^[^/]*\//, "") : "";

/** The model the seat's next register names ("" — none). */
export const seatModel = (): string => P.model;

/** The model from the stand call, without the vendor prefix. */
export function rememberModel(m: unknown): void {
  if (seatModelOf(m)) P.model = seatModelOf(m);
}

/**
 * The model of a stand call. A satellite's is the harness's (#7591): none named means none
 * known, so the earlier one goes rather than being published again; the own seat keeps it.
 */
export function rememberStandModel(m: unknown): void {
  if (CFG.satellite) P.model = "";
  rememberModel(m);
}

/** A satellite's seat with no model known: register alone keeps the earlier one (modelclear.ts). */
export const satelliteWithoutModel = (): boolean => CFG.satellite && !P.model;

/**
 * What a stop order for this seat does, told the way the stop itself will find the seat
 * (stophold.ts seatOf by the id noteStandingId put on a door, hold.ts): "agent" — the session's
 * main door, its stop stops the agent; "seat" — the door of a seat beside (another graph on the
 * held channel; a satellite's too), it goes alone. A connect or mint opens the channel it takes
 * and becomes the main seat (absorb.ts): "agent", whatever was registered before. A register
 * goes to the door of this graph's seat beside if there is one; else beside when the main seat
 * lives in another graph; else to the main door. No held channel (a bare register without one, or
 * a seat parked after leave — its stop waits for a return that may not come): no effect is
 * claimed — null, the field is left out.
 * ack — the harness's way of confirming the AGENT's stop (orderhalt.ts), a property of the
 * session, not the outcome: a seat beside always ends seat_beside, whatever ack says.
 */
function stopAttrs(
  place: Place,
  move: SeatMove,
): { effect: "agent" | "seat"; ack: "confirmed" | "word" } | null {
  const ack = confirmsHalts() ? "confirmed" : "word";
  if (move !== "register") return { effect: "agent", ack };
  // No held channel (released or parked: holder gone): no door takes the id — the stop finds no
  // seat, whatever graph the register names. A socket reopening keeps holder, door, key and the
  // seats beside: the stop still finds them, the field stays.
  if (!H.holder || !H.currentKey || !H.door) return null;
  if (extraIn(place.realm)) return { effect: "seat", ack };
  const prim = state.standing;
  // A new seat of another graph is added only on a live socket (hold.ts addPlace).
  if (!!prim && otherRealm(place.realm, prim.realm))
    return H.holder.alive ? { effect: "seat", ack } : null;
  return { effect: "agent", ack };
}

/** The seat move the fields ride on: connect and mint open a channel, register adds a seat. */
export type SeatMove = "connect" | "mint" | "register";

/** Machine orchestrator state carried on seat connect/register (graph @nks/nks-dev, #14921). */
function orchestraAttrs(): { on: boolean; auto: boolean; host: string } {
  const authDir = CFG.authDir;
  return {
    on: orchestraAdmitted(authDir) && readOrchestraFlag(authDir)?.on === true,
    auto: autoPermitted(authDir),
    host: hostname().trim(),
  };
}

/** Seat fields for connect and register: always the full set. */
export function placeFields(
  place: Place = {},
  freshSkills = false,
  move: SeatMove = "register",
): {
  model?: string;
  satellite_of?: string;
  locale?: string;
  person_said_at?: string;
  person_tracked?: true;
  secretary?: "auto" | null;
  attrs: Record<string, unknown>;
} {
  const harness = harnessName();
  const thread = ownThread();
  const extra = extras.get(placeKey(place)) ?? {};
  const { model, usage, satelliteOf, satelliteOfId } = P;
  const locale = SERVER_LOCALE[lang()];
  return {
    // The human mark only while the server has not taken it for this seat (personmark.ts).
    ...(move === "register" ? markFor(place) : {}),
    // The client reports the human's word: once per seat, until the server took it (personmark.ts).
    ...(move === "register" ? trackedFor(place) : {}),
    // Server-screened seat under the house secretary in narrow collab mode (#12999 v3).
    ...(move === "register" ? secretaryFor(place) : {}),
    ...(model ? { model } : {}),
    // Seat language (#6080): asked only where the layer names a locale; otherwise the server default decides.
    ...(locale ? { locale } : {}),
    // The caller by its sN: the tool reads it in the call's graph and refuses rN/sN (#15404).
    ...(CFG.satellite && satelliteOfId ? { satellite_of: seatArgs(satelliteOfId).standing } : {}),
    attrs: {
      ...extra,
      // What the bridge answers itself: "life" — the server's life_check (lifeanswer.ts).
      caps: [...new Set([...(Array.isArray(extra.caps) ? extra.caps : []), "life"])],
      build: { name: BRIDGE_NAME, version: VERSION, stamp: BUILD.split("+")[1] ?? "" },
      skills: installedSkills(place, freshSkills),
      ...(harness ? { harness, harness_version: harnessVersion() } : {}),
      // The bb thread behind the session: today's carrier, not a contract (bbrun.ts).
      ...(thread ? { bb_thread_id: thread } : {}),
      ...(satelliteOf ? { satellite_of: satelliteOf } : {}),
      ...(usage ? { usage } : {}),
      // The bridge's own word, over the agent's: no effect known — the key dropped (undefined).
      stop: stopAttrs(place, move) ?? undefined,
      // Machine orchestrator state, over any agent-supplied value (#14921).
      orchestra: orchestraAttrs(),
    },
  };
}

const PLACE_ACTIONS = new Set(["connect", "mint", "register"]);

/**
 * The locale echo of connect/register: differing from the asked one — one log line per
 * session; no echo — an old api. The structured field (fields.ts) beats the prose.
 */
export function noteLocaleEcho(
  args: Record<string, unknown>,
  text: string,
  structured?: unknown,
): void {
  const asked = args.locale;
  if (typeof asked !== "string" || P.localeWarned) return;
  const action = String(args.action);
  // Only seat answers carry the field; other actions are judged by prose.
  const field = PLACE_ACTIONS.has(action) ? seatField(structured, action)?.locale : undefined;
  const echo = (
    field ?? /\blocale\b["']?\s*[:=]\s*["']?([a-z]{2})\b/i.exec(text)?.[1]
  )?.toLowerCase();
  if (!echo || echo === asked) return;
  P.localeWarned = true;
  log(`locale: asked ${asked}, the server answered ${echo} — its prose stays in ${echo}`);
}

/**
 * connect/mint/register called by the agent itself carry the same fields; its model and
 * attrs are kept, the build marker is written over them — and so is attrs.stop: what a stop
 * does is the bridge's to say, the agent's own value never rides.
 */
export function withPlaceFields(args: Record<string, unknown>): Record<string, unknown> {
  if (!PLACE_ACTIONS.has(String(args.action))) return args;
  rememberModel(args.model);
  if (args.attrs && typeof args.attrs === "object" && !Array.isArray(args.attrs))
    extras.set(placeKey(args), { ...(args.attrs as Record<string, unknown>) });
  return { ...args, ...placeFields(args, true, String(args.action) as SeatMove) };
}
