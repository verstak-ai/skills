// Operator-only local RPC on the session holding the seat (graph @nks/nks-dev, node #15408).
import { closeSync, constants, fstatSync, openSync, readFileSync } from "node:fs";
import { join } from "node:path";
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
import { state } from "./transport.ts";
import type { JsonRpcMessage } from "./types.ts";

const refused = (): never => {
  throw new Error("unconfirmed_channel_transfer");
};
function operatorPlan() {
  const fd = openSync(
    join(CFG.authDir, "transfer.json"),
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.uid !== process.getuid?.() || stat.mode & 0o077 || stat.size > 8192)
      return refused();
    const p = JSON.parse(readFileSync(fd, "utf8")) as {
      from: string;
      to: string;
      sameDatabase: true;
      previous: Parameters<typeof transferRegistration>[2];
      receipt?: unknown;
    };
    if (p.sameDatabase !== true || p.from === p.to) return refused();
    for (const value of [p.from, p.to]) {
      const url = new URL(value);
      if (
        typeof value !== "string" ||
        !["https:", "http:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
      )
        return refused();
    }
    return p;
  } finally {
    closeSync(fd);
  }
}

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
  const hello = [...door.ring].reverse().find((r) => r.frame?.type === "hello")?.frame;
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
