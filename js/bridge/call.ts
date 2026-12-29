// The bridge's own tool calls (board, connect, register), absorbed like proxied ones;
// an accepted register is remembered by the standing.
import { CALL, SPAWNED_FOR, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { rememberMindRealmList } from "../shared/mindslice.ts";
import { isEmptySpawnPlaceholder, wirePair } from "../shared/spawned-for.ts";
import { absorbChannelReply, socketIn } from "./absorb.ts";
import { hasSettings } from "./capabilities.ts";
import { claimReply } from "./claimdelivery.ts";
import { launchSeatHeld } from "./claimseat.ts";
import { errorMessage } from "./errors.ts";
import { structuredOf } from "./fields.ts";
import { holdsChannel, ledKey } from "./hold.ts";
import { keyOf } from "./holdrecord.ts";
import { noteTaken } from "./holdstate.ts";
import { normKarta, normName } from "./names.ts";
import { SEAT_CALLS, seatCallModel } from "./passportmodel.ts";
import { noteLocaleEcho } from "./placefields.ts";
import { extraIn } from "./places.ts";
import { apiRealmList, noteChannelAddress } from "./realmapi.ts";
import {
  canonRealm,
  otherRealm,
  OWN_REALM,
  resolvedRealm,
  resolveRealms,
  shortRealm,
  unknownRealm,
  unresolvedWord,
} from "./realms.ts";
import { type Refusal, refusalOf } from "./refusal.ts";
import { OWN_CALL_PREFIX } from "./repeat.ts";
import { launchBasis, refuseClaim, rememberBasis } from "./spawned-for.ts";
import { noteStanding, replyText } from "./standing.ts";
import { log } from "./streams.ts";
import { takingSeat } from "./taking.ts";
import { post, state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

/**
 * One seat per bridge in a graph; a seat in another graph stands beside on the same
 * channel (graph @nks/nks-dev, nodes #5154, #5838). Returns the led key when another
 * seat is asked, else null. Realms compare in canonical @owner/slug form; an unresolved
 * name never gets here (unresolvedRefusal). In another graph the rule compares against
 * the seat this bridge already leads there, if any.
 */
export function leadsOtherPlace(realm: unknown, karta: unknown, name: unknown): string | null {
  const led = ledKey();
  const prim = state.standing;
  if (!led || !prim) return null;
  const ex = extraIn(realm);
  const beside = ex?.door.key;
  const s = ex ? ex.standing : prim;
  if (!ex && otherRealm(realm, prim.realm)) return null;
  const k = normKarta(karta);
  const n = normName(name);
  // "agent" is always own; anything else, "me" included, compares literally
  // (graph @nks/nks-dev, node #5154).
  const sameKarta = k === "agent" || k === String(s.karta);
  return sameKarta && n === (s.name ?? "") ? null : (beside ?? led);
}

/**
 * The graph list's text in the realm tool's line form; unread — null. The api's list first, for
 * every session (realmapi.ts, #12113); unread there — the realm tool where the session has
 * settings, else the names go as given and the log says so.
 */
export async function realmList(): Promise<string | null> {
  const api = await apiRealmList();
  if ("text" in api) {
    // The whole list, as the realm tool's: the personal slice reuses it (shared/mindslice.ts).
    rememberMindRealmList(api.text, { action: "list", realms: api.refs.map((ref) => ({ ref })) });
    return api.text;
  }
  if (!hasSettings()) {
    log(`graph list unread (api: ${api.why}); no settings tools here — graph names go as given`);
    return null;
  }
  const r = await callTool(tool("realm"), { action: "list" });
  return r.isError ? null : r.text;
}

/**
 * A bare slug the graph list did not resolve before connect: hello and register name the graph rN
 * (#15404), and an unresolved name is never matched with it — the seat would stay deaf. The
 * connect's own address leads to the api, whose list is read before the socket opens.
 */
async function nameGraph(realm: unknown, socket: string | null): Promise<void> {
  if (!socket || realm === OWN_REALM || shortRealm(realm) || resolvedRealm(realm)) return;
  noteChannelAddress(socket);
  await resolveRealms([realm], realmList);
}

/** Resolves the call's and the led seats' realms to @owner/slug with one realm list. */
export async function resolveAgainstLed(realm: unknown): Promise<void> {
  const prim = state.standing;
  if (!prim || !ledKey() || String(realm ?? "").trim() === prim.realm) return;
  await resolveRealms([realm, prim.realm, ...state.places.map((p) => p.realm)], realmList);
}

/** Realms of the led seats, canonical where known. */
export const heldRealms = (): string[] =>
  [state.standing, ...state.places].filter((s) => !!s).map((s) => canonRealm(s?.realm));

/**
 * An unresolved realm name against the led seats is neither "same" (it would block a seat
 * beside) nor "other" (it would bypass the one-seat rule):
 * refuse aloud asking for @owner/slug (graph @nks/nks-dev, nodes #5154, #5838).
 */
export function unresolvedRefusal(realm: unknown): string | null {
  if (!ledKey() || !state.standing) return null;
  const held = [state.standing, ...state.places];
  return held.some((s) => unknownRealm(realm, s.realm))
    ? unresolvedWord(realm, heldRealms())
    : null;
}

/**
 * Who listens on the asked seat; "unknown" — the board did not read, or a direct call reads
 * no board. When not "free", take=true is not advised
 * (graph @nks/nks-dev, node #6706).
 */
export type AskedHearing = "free" | "other" | "unknown";

/** Refusal word, advising by how the asked seat differs from the led one. */
export function otherPlaceWord(
  led: string,
  asked: string,
  sameName = false,
  hearing: AskedHearing = "free",
): string {
  const w = words(CALL);
  const same = sameName ? w.sameNamePrefix() : "";
  const advice =
    hearing !== "free"
      ? same + w.heardAdvice(hearing === "other", asked, led)
      : led === asked
        ? w.sameKeysAdvice()
        : sameName
          ? w.sameNameAdvice()
          : w.takeOtherAdvice();
  const Advice = `${advice.charAt(0).toUpperCase()}${advice.slice(1)}`;
  return w.otherPlace(led, asked, Advice);
}

/**
 * A seat in another graph stands beside only on this bridge's live channel;
 * without it a new connect would silently drop the led seat. Refusal or null.
 */
export function besideRefusal(realm: unknown, how: "stand" | "connect"): string | null {
  const prim = state.standing;
  const led = ledKey();
  if (!led || !prim || !otherRealm(realm, prim.realm)) return null;
  if (how === "stand" && holdsChannel()) return null;
  return how === "connect" ? words(CALL).besideConnect(led) : words(CALL).besideStand(led);
}

const refusal = (msg: JsonRpcMessage, text: string): JsonRpcMessage => ({
  jsonrpc: "2.0",
  id: msg.id,
  result: { isError: true, content: [{ type: "text", text }] },
});

/** Proxied connect/mint/register for another seat while one is led: refused aloud, not swapped silently. */
export function crossPlaceRefusal(msg: JsonRpcMessage): JsonRpcMessage | null {
  if (msg?.method !== "tools/call" || msg.params?.name !== tool("channel")) return null;
  const a = msg.params.arguments ?? {};
  if (!["connect", "mint", "register"].includes(String(a.action))) return null;
  const realm = typeof a.realm === "string" ? a.realm.trim() : "";
  const unresolved = unresolvedRefusal(realm);
  if (unresolved) return refusal(msg, unresolved);
  if (a.action !== "register") {
    const word = besideRefusal(realm, "connect");
    if (word) return refusal(msg, word);
  }
  const karta = normKarta(a.karta ?? state.standing?.karta ?? "");
  const name = normName(a.name);
  const led = leadsOtherPlace(realm, karta, name);
  if (!led) return null;
  const asked = keyOf(realm, karta, name);
  const sameName = name === (state.standing?.name ?? "");
  return refusal(msg, otherPlaceWord(led, asked, sameName, "unknown")); // the board is not read here
}

export interface Answer {
  text: string;
  isError: boolean;
  /** The reply's structuredContent as is, when the server sent one. */
  structured?: unknown;
  /** The server's structured refusal (fields.ts). */
  refusal?: Refusal;
}

let seq = 0;

async function ask(
  name: string,
  args: Record<string, unknown>,
  requestHeaders?: Record<string, string>,
  signal?: AbortSignal,
): Promise<{ msg: JsonRpcMessage; got: JsonRpcMessage | null }> {
  const id = `${OWN_CALL_PREFIX}${++seq}`;
  const msg: JsonRpcMessage = {
    jsonrpc: "2.0",
    id,
    method: "tools/call",
    params: { name, arguments: args },
  };
  let reply: JsonRpcMessage | null = null;
  await post(
    msg,
    (m) => {
      if (m.id === id) reply = m;
    },
    false,
    requestHeaders,
    signal,
  );
  return { msg, got: reply as JsonRpcMessage | null };
}

/** Seat connect and mint run under the taking intent up to the holding record (taking.ts). */
export const callTool = async (
  name: string,
  args: Record<string, unknown>,
  requestHeaders?: Record<string, string>,
  signal?: AbortSignal,
): Promise<Answer> => {
  if (args.spawned_for === null || isEmptySpawnPlaceholder(args.spawned_for)) {
    const clean = { ...args };
    delete clean.spawned_for;
    args = clean;
  }
  try {
    if (name === tool("channel") && args.action === "register") {
      if (Object.hasOwn(args, "previous"))
        return { text: "unconfirmed_channel_transfer", isError: true };
      const basis = launchBasis(args);
      rememberBasis(args, basis);
      if (basis) args = { ...args, spawned_for: wirePair(basis) };
    }
    return await (name === tool("channel")
      ? takingSeat(args, () => answer(name, args, requestHeaders, signal))
      : answer(name, args, requestHeaders, signal));
  } catch (e) {
    if (name === tool("channel") && args.action === "register" && args.spawned_for) {
      const text = `${words(SPAWNED_FOR).echo()} ${errorMessage(e)}`;
      if (!launchSeatHeld()) refuseClaim(text);
      return { text, isError: true };
    }
    throw e;
  }
};

async function answer(
  name: string,
  args: Record<string, unknown>,
  requestHeaders?: Record<string, string>,
  signal?: AbortSignal,
): Promise<Answer> {
  // One send: a register's retry after a seat-open race lives in the gate (registergate.ts).
  const { msg, got: reply } = await ask(name, args, requestHeaders, signal);
  let got = reply;
  if (!got) {
    if (args.spawned_for && !launchSeatHeld()) refuseClaim(words(SPAWNED_FOR).echo());
    return { text: words(CALL).noReply(), isError: true };
  }
  got = claimReply(msg, got);
  const structured = structuredOf(got);
  const refusal = refusalOf(got);
  // Only the whole list says whether the account has a mind: a filtered one would cache a false "none".
  const wholeList =
    name === tool("realm") && args.action === "list" && Object.keys(args).length === 1;
  if (wholeList && !got.error && !got.result?.isError)
    rememberMindRealmList(replyText(got), structured);
  if (name === tool("channel")) {
    noteLocaleEcho(args, replyText(got), structured);
    const ok = !got.error && !got.result?.isError;
    if (ok) noteTaken(args); // the stand call's stop guard (standundo.ts)
    if (args.action === "register") noteStanding(msg, got);
    if (args.action === "connect") {
      if (ok) await nameGraph(args.realm, socketIn(got));
      got = absorbChannelReply(msg, got);
    }
    // The seat's model (#334) — after the seat is held, matched by the answer's own seat.
    if (ok && SEAT_CALLS.has(String(args.action))) seatCallModel(args, got);
  }
  return {
    text: replyText(got),
    isError: !!got.error || !!got.result?.isError,
    ...(structured !== undefined ? { structured } : {}),
    ...(refusal ? { refusal } : {}),
  };
}

export const short = (s: string, n = 300): string => (s.length > n ? `${s.slice(0, n)}…` : s);

// Seat moves run one at a time, per session (seatmoves.ts).
export { serialized } from "./seatmoves.ts";
