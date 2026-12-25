// A launch's continuation takes its run's seat back (graph @nks/nks-dev, node #12904; LAB, Claude
// Code woken by a word): the woken harness starts a new bridge that stands nothing — its agent goes
// straight to the case — and every call answered 422 standing_not_held. A session raised for a
// launch, holding no seat, before its agent's first own call returns the seat its own launch stood
// on: the one hold record whose spawned_for is this session's launch pair (anotherLaunch keeps a
// record of another launch from it, #12863). Once per session; a stand takes its own way back.
// A bb thread's session of a harness that names none of its own returns the same way (graph
// @nks/nks-dev, node #14878), as soon as its bridge is up: its conversation's seat sleeps at the
// daemon, and the word that woke the thread enters by that seat. The calls that came meanwhile wait.
import { ID_PREFIX, method, SPAWNED_FOR_ENV, tool } from "../delivery/index.ts";
import { envOf, inSessionScope, scoped } from "../shared/scope.ts";
import { sameSpawn, type SpawnedFor, spawnJson } from "../shared/spawned-for.ts";
import { ownThread } from "./bbrun.ts";
import { notifiedClient } from "./client.ts";
import { CFG } from "./config.ts";
import { ledKey } from "./hold.ts";
import { conversationSeat, type HoldRecord, holdRecordsWhere, keyOf } from "./holdrecord.ts";
import { resumeByOrigin } from "./standdelivery.ts";
import { log } from "./streams.ts";
import { type JsonRpcMessage } from "./types.ts";

const S = scoped(() => ({
  tried: false,
  /** The thread's return was judged, once per session. */
  up: false,
  /** The thread's return under way: what comes after it waits. */
  thread: null as Promise<void> | null,
  failed: null as string | null,
}));

/** Why the thread's seat did not come back: the next stand's answer says it, once. */
export function takeReturnFailed(): string[] {
  const word = S.failed;
  S.failed = null;
  return word ? [word] : [];
}

/** The session's own launch pair; undefined — not a launch (or a satellite: the pair is its
 * launcher's), or one that does not parse. */
function ownPair(): SpawnedFor | undefined {
  if (CFG.satellite) return undefined;
  const env = envOf(SPAWNED_FOR_ENV);
  if (env === undefined) return undefined;
  try {
    return spawnJson(env);
  } catch {
    return undefined;
  }
}

/** The agent's own call that needs its seat: not a stand or a take (they find their own way). */
function agentTurn(msg: JsonRpcMessage): boolean {
  if (msg?.method !== "tools/call" || String(msg.id ?? "").startsWith(ID_PREFIX)) return false;
  const name = msg.params?.name;
  if (name === tool("stand")) return false;
  return !(
    name === tool("channel") &&
    ["connect", "mint", "register"].includes(String(msg.params?.arguments?.action))
  );
}

/** The return due ahead of `msg`: a resume of the launch's own seat by its key; null — none. */
export function launchReturn(msg: JsonRpcMessage): JsonRpcMessage | null {
  if (S.tried || !inSessionScope() || !agentTurn(msg) || ledKey()) return null;
  S.tried = true;
  const pair = ownPair();
  if (!pair) return null;
  const recs = holdRecordsWhere(
    (r) => !!r.spawned_for && sameSpawn(r.spawned_for, pair) && r.left !== true,
  );
  if (recs.length !== 1) return null;
  const [r] = recs;
  return {
    jsonrpc: "2.0",
    id: `${ID_PREFIX}launch-return`,
    method: method("resume"),
    params: { key: keyOf(r.realm, r.karta, r.name) },
  };
}

/** The seat due back to the bb thread of a harness that asks for none itself. */
const threadSeat = (): HoldRecord | null =>
  CFG.satellite || !inSessionScope() || !ownThread() || notifiedClient() || ledKey()
    ? null
    : conversationSeat();

async function returnThreadSeat(rec: HoldRecord): Promise<void> {
  const reply = await resumeByOrigin({
    jsonrpc: "2.0",
    id: `${ID_PREFIX}thread-return`,
    method: method("resume"),
    params: { key: keyOf(rec.realm, rec.karta, rec.name) },
  });
  if (!reply.result?.resumed) S.failed = `${rec.name}: ${String(reply.result?.word ?? "")}`;
}

/** The launch's seat returned ahead of `msg` when due; a failed return is said, the call goes on. */
export async function returnLaunchSeat(msg: JsonRpcMessage): Promise<void> {
  const up =
    msg?.method === "notifications/initialized" ||
    (msg?.method === "tools/call" && !String(msg.id ?? "").startsWith(ID_PREFIX));
  if (up && !S.up) {
    S.up = true;
    const rec = threadSeat();
    if (rec)
      S.thread = returnThreadSeat(rec).catch((e: Error) => log(`thread return: ${e.message}`));
  }
  if (up && S.thread) await S.thread;
  const back = launchReturn(msg);
  if (back) await resumeByOrigin(back).catch((e: Error) => log(`launch return: ${e.message}`));
}
