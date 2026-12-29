// What the bridge takes from proxied channel replies: connect/mint and its own
// revoke/close (graph @nks/nks-dev, nodes #4233, #5033, #5012). The socket secret is
// cut out, holding goes to hold.ts; an own revoke releases the seat quietly.
import { ABSORB, tool } from "../delivery/index.ts";
import { STATUS_RE, statusUrl as deriveStatusUrl } from "../shared/api/channel.ts";
import { words } from "../shared/lang.ts";
import { CFG } from "./config.ts";
import { reportHoldEnd } from "./endreport.ts";
import { seatField, structuredOf } from "./fields.ts";
import {
  besideKeyIn,
  holdStanding,
  releaseStanding,
  setClosingOwn,
  setRevokingBeside,
  setRevokingOwn,
  standingIdIn,
} from "./hold.ts";
import { receiptBinding } from "./hold-binding.ts";
import { keyOf, noteStoodAt } from "./holdrecord.ts";
import { H, stoppedInMove } from "./holdstate.ts";
import { holdWords } from "./holdwords.ts";
import { listenBlock } from "./listen.ts";
import { normKarta } from "./names.ts";
import { dropExtra, extraIn } from "./places.ts";
import { learnRealm, otherRealm } from "./realms.ts";
import { lateSeat } from "./runend.ts";
import { rememberedPlace, replyText } from "./standing.ts";
import { log } from "./streams.ts";
import { type Standing, state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

const SOCKET_RE =
  /wss:\/\/[^\s"'`<>)\]]+|ws:\/\/(?:127\.0\.0\.1|\[?::1\]?|localhost)(?::\d+)?\/[^\s"'`<>)\]]+/;
const trim = (s: string): string => s.replace(/[.,;:!?»"')\]]+$/, "");

/**
 * The secret never leaves the bridge (graph @nks/nks-dev, nodes #4233, #5033):
 * socket and status addresses are cut from the reply, so no harness door can
 * take the socket from the agent itself.
 */
const hideAddresses = (text: string): string =>
  text
    .replace(new RegExp(SOCKET_RE.source, "g"), words(ABSORB).socketHidden())
    .replace(new RegExp(STATUS_RE.source, "g"), words(ABSORB).statusHidden());

/** The channel address a connect or mint reply names; none — null. */
export function socketIn(reply: JsonRpcMessage): string | null {
  const socket = SOCKET_RE.exec(replyText(reply))?.[0];
  return socket ? trim(socket) : null;
}

/**
 * A connect/mint reply passed through the bridge: hold its socket and append what
 * the server cannot know — the exact listen command and the busy-file path.
 * Returns the appended reply, else the original.
 */
export function absorbChannelReply(msg: JsonRpcMessage, reply: JsonRpcMessage): JsonRpcMessage {
  const a = msg?.params?.arguments;
  if (msg?.params?.name !== tool("channel")) return reply;
  if (a?.action !== "connect" && a?.action !== "mint") return reply;
  if (reply?.error || reply?.result?.isError) return reply;
  if (stoppedInMove()) return reply; // the stand call takes the seat off again and says the stop (standundo.ts)
  const text = replyText(reply);
  const socket = SOCKET_RE.exec(text)?.[0];
  if (!socket) return reply;
  const status = STATUS_RE.exec(text)?.[0];
  if (a.realm && a.karta != null) {
    // A connect that names a seat holds key, socket and busy file under THAT name,
    // even if the bridge held another before: the label must not lie.
    state.standing = rememberedPlace(a.realm, a.karta, a.name); // normalized, as register does
  }
  const connectSeat = seatField(structuredOf(reply), a.action);
  if (connectSeat?.realm && typeof a.realm === "string" && a.realm.trim().startsWith("@"))
    learnRealm(connectSeat.realm, a.realm.trim());
  const url = trim(socket);
  const statusUrl = status ? trim(status) : deriveStatusUrl(url);
  // Answered after the run's end: nobody is left to listen, no socket opens (runend.ts).
  const late =
    !!state.standing &&
    lateSeat(
      state.standing,
      url,
      statusUrl,
      connectSeat?.seat_id ?? null,
      receiptBinding(connectSeat),
    );
  if (!late) {
    // A connect onto another place than the held one is a stand on it: its era is now (case №954).
    // The same place again (a pause's re-arm, a repeat) keeps its era; a return does not come here.
    const s = state.standing;
    if (s && keyOf(s.realm, s.karta, s.name ?? "") !== H.currentKey)
      noteStoodAt(keyOf(s.realm, s.karta, s.name ?? ""), Date.now());
    holdStanding(url, statusUrl);
  }
  const content = reply.result?.content;
  if (Array.isArray(content)) {
    for (const c of content) if (typeof c?.text === "string") c.text = hideAddresses(c.text);
    if (!late) content.push({ type: "text", text: (listenBlock() ?? "").trim() });
  }
  return reply;
}

/**
 * An own revoke (of the standing the bridge holds) is not a dead token: the socket
 * is released before close 4001 arrives and the binding forgotten, otherwise the
 * holder announces "token dead, call connect" and an obedient agent recreates the
 * seat it just revoked (witnessed in pi and OpenCode). The server reply passes as is.
 */

/** Whether this call revokes the standing the bridge holds. */
function revokesOwn(msg: JsonRpcMessage): boolean {
  const a = msg?.params?.arguments;
  if (msg?.params?.name !== tool("channel") || a?.action !== "revoke") return false;
  const s = state.standing;
  if (!s || besideKeyIn(a.realm)) return false; // another graph's seat is revoked alone (absorbRevokeReply)
  return names(a, s) && !otherRealm(a.realm, s.realm);
}

/** Revoke by explicit id takes precedence over the default own name (graph #9821). */
function names(a: Record<string, unknown>, s: Standing): boolean {
  if (a.channel != null) {
    const id = standingIdIn(s.realm);
    return (
      typeof a.channel === "string" &&
      id !== null &&
      a.channel.trim() === id &&
      normKarta(a.karta ?? s.karta) === normKarta(s.karta)
    );
  }
  const asked = typeof a.standing === "string" ? a.standing.trim() : "";
  // The seat's number in its graph, s<N> (graph @nks/nks-dev, node #15404).
  const number = standingIdIn(s.realm)?.split("/")[1];
  const own =
    asked === "" ||
    asked === "mine" ||
    asked === number ||
    asked === (s.name ?? "") ||
    asked.endsWith(`:${s.name ?? ""}`);
  return own && normKarta(a.karta ?? s.karta) === normKarta(s.karta); // "#931" too (#6987)
}

/**
 * Before sending an own revoke/close: close 4001 arrives on the socket before the
 * HTTP reply, and without this mark the bridge would declare the token dead.
 */
export function expectOwnRevoke(msg: JsonRpcMessage): void {
  if (revokesOwn(msg)) setRevokingOwn(true);
  if (closesOwn(msg)) setClosingOwn(true);
  const beside = revokesBeside(msg);
  if (beside) {
    besideRevokes.set(msg, beside);
    setRevokingBeside(beside, true);
  }
}

/** The holds whose end the vest already said (sayHoldEnd). */
const endSaid = new WeakSet<object>();

/**
 * An own revoke or close ends the main seat's hold, and the session with it (graph
 * @nks/nks-dev, node #12779): the vest goes by the seat's token before the call — after it the
 * token is dead. A satellite's end keeps its own way (satend.ts); a seat not held has no token.
 * Once per hold (its door): a call repeated after a lost session or a refusal says it no more.
 */
export async function sayHoldEnd(msg: JsonRpcMessage): Promise<void> {
  const door = H.door;
  if (CFG.satellite || !door || !H.currentUrl || !(revokesOwn(msg) || closesOwn(msg))) return;
  if (endSaid.has(door)) return;
  endSaid.add(door);
  const { how, why } = await reportHoldEnd(H.currentUrl, "self");
  const action = String(msg.params?.arguments?.action);
  if (how !== "stopped") log(`the hold's end before the own ${action}: ${how} (${why})`);
}

/** The own revoke or close refused after the vest said the end: no event undoes it — said. */
function refusedAfterEnd(action: string): void {
  if (H.door && endSaid.has(H.door))
    log(`the own ${action} refused after the vest said the hold's end — the api keeps it`);
}

/**
 * The seat beside an own revoke takes off, by the call: its standing_ended may drop the
 * seat before the answer, so the answer clears the mark by this, not by the seat (stophold.ts).
 */
const besideRevokes = new WeakMap<JsonRpcMessage, string>();

function revokesBeside(msg: JsonRpcMessage): string | null {
  const a = msg?.params?.arguments;
  if (msg?.params?.name !== tool("channel") || a?.action !== "revoke") return null;
  const beside = extraIn(a.realm);
  return beside && names(a, beside.standing) ? beside.door.key : null;
}

function settleBesideRevoke(msg: JsonRpcMessage): void {
  const key = besideRevokes.get(msg);
  if (!key) return;
  besideRevokes.delete(msg);
  setRevokingBeside(key, false);
}

/**
 * An own close — the channel of the seat the bridge holds, with all its seats: like
 * an own revoke, not a dead token (graph @nks/nks-dev, node #6634).
 */
function closesOwn(msg: JsonRpcMessage): boolean {
  const a = msg?.params?.arguments;
  if (msg?.params?.name !== tool("channel") || a?.action !== "close") return false;
  const s = state.standing;
  return !!s && (!otherRealm(a.realm, s.realm) || !!besideKeyIn(a.realm)); // a beside seat's graph is the same channel
}

/**
 * The call ended without its reply absorbed (failed, refused by transport): clear the
 * own revoke/close mark, or the next real dead token would be released quietly.
 */
export function settleOwnRevoke(msg: JsonRpcMessage): void {
  if (msg?.params?.name !== tool("channel")) return;
  const action = msg.params.arguments?.action;
  // Still marked: no reply was absorbed — the call failed after the vest said the end.
  const unanswered = (action === "revoke" && H.revokingOwn) || (action === "close" && H.closingOwn);
  if (action === "revoke") setRevokingOwn(false);
  if (action === "close") setClosingOwn(false);
  if (unanswered) refusedAfterEnd(`${action} (no answer)`);
  settleBesideRevoke(msg);
}

export function absorbCloseReply(msg: JsonRpcMessage, reply: JsonRpcMessage): JsonRpcMessage {
  if (msg?.params?.name !== tool("channel") || msg?.params?.arguments?.action !== "close")
    return reply;
  setClosingOwn(false);
  const refused = !!(reply?.error || reply?.result?.isError);
  if (refused && closesOwn(msg)) refusedAfterEnd("close");
  // 4001 overtook the reply — the seat is already released (hold.ts).
  if (refused || !closesOwn(msg)) return reply;
  releaseStanding(holdWords().closedOwn(), true, false, true);
  state.standing = null;
  state.standingSession = null;
  log("channel closed by this session — released quietly, binding forgotten");
  return reply;
}

export function absorbRevokeReply(msg: JsonRpcMessage, reply: JsonRpcMessage): JsonRpcMessage {
  if (msg?.params?.name !== tool("channel") || msg?.params?.arguments?.action !== "revoke")
    return reply;
  setRevokingOwn(false);
  settleBesideRevoke(msg);
  const a = msg.params.arguments;
  // A refusal is the server's word as it came (a seat ends whole, #11446).
  if (reply?.error || reply?.result?.isError) {
    if (revokesOwn(msg)) refusedAfterEnd("revoke");
    return reply;
  }
  const beside = extraIn(a.realm);
  if (beside && names(a, beside.standing)) {
    // Another graph's seat revoked by us: drop its door and record, the channel stays (#5838).
    dropExtra(beside.door.key, holdWords().revokedOwn(), true, "own");
    return reply;
  }
  if (!revokesOwn(msg)) return reply;
  const name = state.standing?.name ?? "unnamed";
  releaseStanding(holdWords().revokedOwn(), true, false, true);
  state.standing = null;
  state.standingSession = null;
  log(`standing revoked by this session — released quietly, binding forgotten (${name})`);
  return reply;
}
