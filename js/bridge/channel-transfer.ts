// (graph @nks/nks-dev, node #15408) One seat, on the old bound session. No socket secrets.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { addressVersion } from "../shared/api/public-version.ts";
import { heldSeat, positiveSeq, seatKey } from "../shared/public-address.ts";
import { parseSpawn, wirePair } from "../shared/spawned-for.ts";
import { operationKey } from "./operation-key.ts";

type Previous = {
  realm: string;
  standing_seq: number;
  channel_seq: number;
  holder_gen: number;
  spawned_for: { room: number; invite: number } | null;
};
type Transfer = {
  home: string;
  server: string;
  destination: string;
  operatorPlan?: Readonly<{ from: string; to: string; sameDatabase: true }>;
  previous: Previous;
  karta: string;
  standing: string;
  current: () => boolean;
  register: (args: Record<string, unknown>) => Promise<unknown>;
};
const refuse = (): never => {
  throw new Error("unconfirmed_channel_transfer");
};
const pair = (v: unknown, realm: string) => (v == null ? null : wirePair(parseSpawn(v, realm)));

export async function prepareTransfer(ctx: Transfer) {
  const { realm, standing_seq, channel_seq, holder_gen, spawned_for } = ctx.previous;
  const { karta, standing } = ctx;
  const name = standing.replace(/^.*:/, "");
  const previous = {
    realm,
    standing_seq,
    channel_seq,
    holder_gen,
    spawned_for: pair(spawned_for, realm),
  };
  if (!ctx.current() || !name || !heldSeat({ ...previous, standing }) || spawned_for === undefined)
    return refuse();
  const { server, destination } = ctx;
  const allowed = () =>
    ctx.current() &&
    ctx.server === server &&
    ctx.destination === destination &&
    !!server &&
    !!destination &&
    server !== destination &&
    ctx.operatorPlan?.sameDatabase === true &&
    ctx.operatorPlan.from === server &&
    ctx.operatorPlan.to === destination;
  if (!allowed()) return refuse();
  const key = operationKey(ctx.home, server, "transfer", previous, karta, standing);
  // Pin the direction before the first send, including a retry after a lost response.
  const planPath = join(ctx.home, "operation-keys", `${key}.direction`);
  const direction = createHash("sha256")
    .update(JSON.stringify([server, destination]))
    .digest("base64url");
  try {
    writeFileSync(planPath, direction, { flag: "wx", mode: 0o600, flush: true });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  if (readFileSync(planPath, "utf8") !== direction) return refuse();
  const matches = (items: unknown) => {
    if (!Array.isArray(items)) return false;
    const selected = items.filter((s) => seatKey(s) === seatKey(previous));
    const s = selected[0];
    if (
      selected.length !== 1 ||
      !heldSeat(s, channel_seq) ||
      s.standing !== standing ||
      s.holder_gen !== holder_gen + 1 ||
      !positiveSeq(s.holder_gen)
    )
      return false;
    try {
      return JSON.stringify(pair(s.spawned_for, realm)) === JSON.stringify(previous.spawned_for);
    } catch {
      return false;
    }
  };
  const proof = {
    ...previous,
    standing,
    previous_holder_gen: holder_gen,
    holder_gen: holder_gen + 1,
  };
  const path = join(ctx.home, "operation-keys", `${key}.transfer`);
  const saved = JSON.stringify({ phase: "await_hello", proof });
  try {
    if (readFileSync(path, "utf8") !== saved) return refuse();
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    const response = (await ctx.register({
      realm,
      karta,
      name,
      previous,
      idempotency_key: key,
    })) as { action?: unknown; seats?: unknown };
    if (
      !allowed() ||
      response?.action !== "register" ||
      !matches(response.seats) ||
      !Array.isArray(response.seats) ||
      !response.seats.some(
        (s) => seatKey(s) === seatKey(previous) && s.previous_holder_gen === holder_gen,
      )
    )
      return refuse();
    try {
      writeFileSync(path, saved, { flag: "wx", mode: 0o600, flush: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
    }
  }
  if (readFileSync(path, "utf8") !== saved) return refuse();
  return {
    path,
    proof,
    accepts: (hello: Record<string, unknown>, from: string) =>
      from === destination &&
      allowed() &&
      hello.type === "hello" &&
      hello.public_addresses === addressVersion &&
      hello.channel_seq === channel_seq &&
      matches(hello.standings),
  };
}
