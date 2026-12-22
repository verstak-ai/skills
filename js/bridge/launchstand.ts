// Inside an orchestrator launch the launch's seat is the session's (graph @nks/nks-dev, #12942;
// case №6456 [71]; LAB 10.12 on 82f2a243, pi): the run stood on its launch seat, its agent stood
// again with a name of its own — the second register carried the launch pair the first had spent,
// the api refused it 422 spawned_for_unknown, and the session's later calls failed with it. A stand
// in the launch seat's graph — any name, role or model, take or not — answers with the launch seat
// already held and sends nothing: the launch's name is set by the orchestrator. A stand in another
// graph (a seat beside) and a busyness line keep their own ways.
import { isStrictEmptyStatusSeating } from "../shared/busyargs.ts";
import { claimReceipt, launchSeatHeld } from "./claimseat.ts";
import { CFG } from "./config.ts";
import { isParked } from "./hold.ts";
import { otherRealm } from "./realms.ts";
import { launchPairOf } from "./spawned-for.ts";
import { standAnswer } from "./standanswer.ts";
import { sw } from "./standwords.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

/** The answer naming the held launch seat; null — not a launch, its seat not held, another graph. */
export async function launchSeatAnswer(msg: JsonRpcMessage): Promise<JsonRpcMessage | null> {
  const held = state.standing;
  if (CFG.satellite || !held?.name) return null;
  const pair = launchPairOf(held);
  if (!pair || !claimReceipt(held) || isParked(held.realm, held.karta, held.name)) return null;
  // Held and bound in the present server session: a lost binding goes the ordinary way (#9959).
  if (!launchSeatHeld()) return null;
  // A busyness line goes its own way (status.ts standStatusOnly).
  const a = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  if (typeof a.status === "string" && !isStrictEmptyStatusSeating(a)) return null;
  const asked = msg.params?.arguments?.realm;
  if (typeof asked === "string" && asked.trim() && otherRealm(asked.trim(), held.realm))
    return null;
  const head = sw().head(held.name, String(held.karta), held.realm, sw().howLaunch());
  return standAnswer(msg, [head], held.realm, pair, false);
}
