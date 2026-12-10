// A launch's continuation takes its run's seat back (graph @nks/nks-dev, node #12904; LAB, Claude
// Code woken by a word): the woken harness starts a new bridge that stands nothing — its agent goes
// straight to the case — and every call answered 422 standing_not_held. A session raised for a
// launch, holding no seat, before its agent's first own call returns the seat its own launch stood
// on: the one hold record whose spawned_for is this session's launch pair (anotherLaunch keeps a
// record of another launch from it, #12863). Once per session; a stand takes its own way back.
import { ID_PREFIX, method, SPAWNED_FOR_ENV, tool } from "../delivery/index.ts";
import { envOf, inSessionScope, scoped } from "../shared/scope.ts";
import { sameSpawn, type SpawnedFor, spawnJson } from "../shared/spawned-for.ts";
import { CFG } from "./config.ts";
import { ledKey } from "./hold.ts";
import { holdRecordsWhere, keyOf } from "./holdrecord.ts";
import { resumeByOrigin } from "./standdelivery.ts";
import { log } from "./streams.ts";
import { type JsonRpcMessage } from "./types.ts";

const S = scoped(() => ({ tried: false }));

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

/** The launch's seat returned ahead of `msg` when due; a failed return is said, the call goes on. */
export async function returnLaunchSeat(msg: JsonRpcMessage): Promise<void> {
  const back = launchReturn(msg);
  if (back) await resumeByOrigin(back).catch((e: Error) => log(`launch return: ${e.message}`));
}
