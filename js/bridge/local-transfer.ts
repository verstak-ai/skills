// Operator-only local RPC on the session holding the seat (graph @nks/nks-dev, node #15408).
import { isDeepStrictEqual } from "node:util";

import { method } from "../delivery/index.ts";
import { addressVersion } from "../shared/api/public-version.ts";
import { seatKey } from "../shared/public-address.ts";
import { wirePair } from "../shared/spawned-for.ts";
import { CFG } from "./config.ts";
import { bindingOf } from "./hold-binding.ts";
import { readHoldRecord } from "./holdrecord.ts";
import { H } from "./holdstate.ts";
import { extraPlaces } from "./places.ts";
import { registerMove } from "./ratelimit.ts";
import { transferRegistration } from "./registergate.ts";
import { readOperatorPlan } from "./transfer-plan.ts";
import { state } from "./transport.ts";
import type { JsonRpcMessage } from "./types.ts";

const refused = (): never => {
  throw new Error("unconfirmed_channel_transfer");
};
const operatorPlan = () => readOperatorPlan(CFG.authDir);

const alone = () => !state.places.length && !extraPlaces().length;

async function run(phase: unknown) {
  const key = H.currentKey;
  const door = H.door;
  const rec = key && readHoldRecord(key, true);
  if (
    !rec ||
    !rec.binding ||
    rec.left ||
    rec.server !== CFG.serverUrl ||
    rec.url !== H.currentUrl ||
    !door?.address ||
    door.addressDerived ||
    !H.holder?.alive ||
    !H.proven ||
    !alone() ||
    H.parked ||
    !state.sessionId ||
    state.sessionId !== state.standingSession
  )
    return refused();
  const plan = operatorPlan();
  const { hello } = H; // apart from the door's ring: twenty frames later it is no longer there
  if (
    !hello ||
    hello.public_addresses !== addressVersion ||
    hello.channel_seq !== rec.binding.channel_seq ||
    hello.standings?.length !== 1 ||
    hello.standings[0].standing !== door.address ||
    !bindingOf(rec, hello) ||
    door.standingId !== seatKey(rec.binding) ||
    door.holderGen !== rec.binding.holder_gen
  )
    return refused();
  const live = { ...rec.binding, spawned_for: rec.spawned_for ? wirePair(rec.spawned_for) : null };
  if (phase === "verify") {
    const n = plan.previous.holder_gen;
    if (
      plan.to !== CFG.serverUrl ||
      !Number.isSafeInteger(n) ||
      n < 1 ||
      !isDeepStrictEqual({ ...plan.previous, holder_gen: n + 1 }, live) ||
      !isDeepStrictEqual(plan.receipt, { ...live, standing: door.address, previous_holder_gen: n })
    )
      return refused();
    return { phase: "confirmed" };
  }
  if (phase !== "prepare" || plan.from !== CFG.serverUrl || !isDeepStrictEqual(plan.previous, live))
    return refused();
  const result = await transferRegistration(
    registerMove("once"),
    { main: true, id: door.standingId },
    live,
    door.address,
    String(rec.karta),
    plan.to,
    plan,
    () =>
      H.door === door &&
      alone() &&
      !!H.holder?.alive &&
      H.proven &&
      H.currentKey === key &&
      H.currentUrl === rec.url &&
      door.holderGen === live.holder_gen &&
      isDeepStrictEqual(operatorPlan(), plan),
  );
  return { phase: "await_hello", receipt: result.proof };
}

export function localTransfer(msg: JsonRpcMessage): Promise<JsonRpcMessage> | null {
  if (msg?.method !== method("transfer")) return null;
  const base = { jsonrpc: "2.0", id: msg.id };
  return run(msg.id == null ? null : msg.params?.phase).then(
    (result) => ({ ...base, result }),
    () => ({ ...base, error: { code: -32000, message: "unconfirmed_channel_transfer" } }),
  );
}
