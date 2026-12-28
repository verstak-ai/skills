// Launch admission precedes automatic replay or any taking path (#9959).
import { SPAWNED_FOR, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import {
  isEmptySpawnPlaceholder,
  parseSpawn,
  spawnReceipt,
  wirePair,
} from "../shared/spawned-for.ts";
import {
  claimIdentity,
  claimReceipt,
  launchSeatHeld,
  noteClaimReceipt,
  noteClaimSeat,
} from "./claimseat.ts";
import { structuredOf } from "./fields.ts";
import { isCanonRealm, resolveShortRealm, shortRealm } from "./realms.ts";
import { refusalOf } from "./refusal.ts";
import { secretaryRetry } from "./secretary-seat.ts";
import {
  claimRefusal,
  hasLaunchSource,
  launchBasis,
  needsLaunchShort,
  noteBbRefusal,
  parseBridgeSpawn,
  refuseClaim,
  rememberBasis,
  validateLaunchEnv,
} from "./spawned-for.ts";
import { replyText, seatIsGone } from "./standing.ts";
import { emit } from "./streams.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

/** A tools/call answered by the bridge with a refusal `text`, nothing sent (deliver.ts too). */
export const refused = (id: JsonRpcMessage["id"], text: string): JsonRpcMessage => ({
  jsonrpc: "2.0",
  id,
  result: { isError: true, content: [{ type: "text", text }] },
});

export function launchAdmission(msg: JsonRpcMessage): JsonRpcMessage | null {
  if (msg.method !== "tools/call") return null;
  const a = msg.params?.arguments;
  const channel = msg.params?.name === tool("channel");
  if (channel && a?.action === "register" && Object.hasOwn(a, "previous"))
    return refused(msg.id, "unconfirmed_channel_transfer");
  const blocked = claimRefusal();
  if (blocked && !(channel && ["revoke", "close"].includes(String(a?.action))))
    return refused(msg.id, blocked);
  const stand = msg.params?.name === tool("stand");
  if (!a || !(stand || (channel && ["connect", "register", "mint"].includes(String(a.action)))))
    return null;
  try {
    if (a.spawned_for === null || isEmptySpawnPlaceholder(a.spawned_for)) delete a.spawned_for;
    if (isCanonRealm(a.realm) && !shortRealm(a.realm)) {
      if (a.spawned_for !== undefined) parseSpawn(a.spawned_for, "r1");
      validateLaunchEnv();
      if (!stand && a.action !== "register" && (a.spawned_for !== undefined || hasLaunchSource(a)))
        throw new Error(words(SPAWNED_FOR).connect());
      return null;
    }
    const basis = launchBasis(a);
    if (basis && !stand && a.action !== "register") throw new Error(words(SPAWNED_FOR).connect());
    if (basis) a.spawned_for = wirePair(basis);
    return null;
  } catch (e) {
    return refused(msg.id, (e as Error).message);
  }
}

/** Resolve @owner/slug → rN when needed and validate/remember a stand launch pair before connect. */
export async function resolveStandLaunch(
  a: Record<string, unknown>,
  realm: string,
  list: () => Promise<string | null>,
): Promise<{ basis?: ReturnType<typeof launchBasis>; error?: string }> {
  if (realm.startsWith("@") && !shortRealm(realm) && needsLaunchShort(a))
    await resolveShortRealm(realm, list);
  try {
    return { basis: launchBasis({ ...a, realm }) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Resolve @owner/slug → rN and validate/remember a raw channel(register) launch pair. */
export async function resolveRegisterLaunch(
  ch: Record<string, unknown>,
  list: () => Promise<string | null>,
): Promise<string | null> {
  if (typeof ch.realm !== "string") return null;
  if (ch.realm.startsWith("@") && !shortRealm(ch.realm)) await resolveShortRealm(ch.realm, list);
  try {
    const basis = launchBasis(ch);
    if (basis) {
      rememberBasis(ch, basis);
      ch.spawned_for = wirePair(basis);
    }
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

export function refuseLaunch(msg: JsonRpcMessage): boolean {
  const reply = launchAdmission(msg);
  if (reply) emit(reply);
  return reply !== null;
}

/** Proxied register: verify before noteStanding can remember it. */
export function claimReply(msg: JsonRpcMessage, reply: JsonRpcMessage): JsonRpcMessage {
  const a = msg.params?.arguments;
  if (reply.id !== msg.id || msg.params?.name !== tool("channel")) return reply;
  if (a?.action === "connect" && !reply.error && !reply.result?.isError)
    noteClaimSeat(a, structuredOf(reply));
  return claimResult(a ?? {}, reply);
}

/** The api's temporary rules (#9959 v13); an unknown rule is no guess, it stays terminal. */
const BUSY_RULES = new Set(["db_pool_busy", "db_unreachable", "realm_busy"]);

/** A refusal that says nothing about the invitation: no rule with no status or 5xx, a busy rule — or the source's rate limit, which the rebind waits out inside itself (#10801). */
function passing(reply: JsonRpcMessage): boolean {
  const r = refusalOf(reply);
  const status = r?.status ?? 0;
  const server = status >= 500 && status < 600;
  if (r?.rule)
    return (
      (BUSY_RULES.has(r.rule) && (server || status === 429)) ||
      (r.rule === "rate_limited" && status === 429)
    );
  return (!status || server) && !seatIsGone(reply);
}

/**
 * Shared by proxied, own and replayed registrations; only the returned pair is proof. `replay` —
 * the bridge's own re-registration: after this target's confirmed claim a passing refusal is the
 * hour's, retried before the next call, and work waits for it (refuseUnbound; #9959).
 */
export function claimResult(
  a: Record<string, unknown>,
  reply: JsonRpcMessage,
  replay = false,
): JsonRpcMessage {
  if (a.action !== "register" || !a.spawned_for) return reply;
  let m = reply;
  if (!m.error && !m.result?.isError) {
    const receipt = spawnReceipt(
      structuredOf(m),
      parseBridgeSpawn(a.spawned_for, a.realm),
      claimIdentity(a),
    );
    if (receipt) noteClaimReceipt(a, receipt);
    else m = refused(reply.id, words(SPAWNED_FOR).echo());
  } else {
    // The gate (or raw channel forwarder) still owes a register without the secretary.
    // Only that answer can settle the launch (graph @nks/nks-dev, #15125).
    if (secretaryRetry(a, replyText(m), refusalOf(m)?.rule)) return m;
    if (replay && claimReceipt(a) && passing(m)) return m;
  }
  // A session holding its confirmed launch seat is not shut by one refused register (#12942).
  if ((m.error || m.result?.isError) && !launchSeatHeld()) {
    const refusal = refusalOf(m);
    if (
      !replay &&
      !claimReceipt(a) &&
      ((refusal?.status === 422 && refusal.rule === "spawned_for_unknown") ||
        (refusal?.status === 409 && refusal.rule === "spawned_for_claimed"))
    )
      noteBbRefusal(a);
    refuseClaim(replyText(m));
  }
  return m;
}

/** A confirmed claim's seat not yet bound on this session: no call goes without its author. */
export function refuseUnbound(msg: JsonRpcMessage): boolean {
  const a = msg.params?.arguments;
  if (msg.method !== "tools/call" || !state.standing || !claimReceipt(state.standing)) return false;
  if (state.standingSession === state.sessionId) return false;
  if (msg.params?.name === tool("channel") && ["revoke", "close"].includes(String(a?.action)))
    return false;
  emit(refused(msg.id, words(SPAWNED_FOR).unbound()));
  return true;
}
