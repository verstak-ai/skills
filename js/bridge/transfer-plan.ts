// (graph @nks/nks-dev, node #15408) Read and validate the operator-owned <authDir>/transfer.json.
import { closeSync, constants, fstatSync, openSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface OperatorTransferPlan {
  from: string;
  to: string;
  sameDatabase: true;
  previous: {
    realm: string;
    standing_seq: number;
    channel_seq: number;
    holder_gen: number;
    spawned_for: { room: number; invite: number } | null;
  };
  receipt?: unknown;
}

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const validHttpUrl = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (
      ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
};

/** Read and validate <authDir>/transfer.json; null if absent or invalid. */
export function tryReadOperatorPlan(authDir: string): OperatorTransferPlan | null {
  let fd: number;
  try {
    fd = openSync(
      join(authDir, "transfer.json"),
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    );
  } catch {
    return null;
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.uid !== process.getuid?.() || stat.mode & 0o077 || stat.size > 8192)
      return null;
    const p = JSON.parse(readFileSync(fd, "utf8")) as unknown;
    if (
      !isRecord(p) ||
      p.sameDatabase !== true ||
      !validHttpUrl(p.from) ||
      !validHttpUrl(p.to) ||
      p.from === p.to ||
      !isRecord(p.previous)
    )
      return null;
    return p as unknown as OperatorTransferPlan;
  } catch {
    return null;
  } finally {
    closeSync(fd);
  }
}

/** Strict variant for local-transfer.ts: throws unconfirmed_channel_transfer if missing/invalid. */
export function readOperatorPlan(authDir: string): OperatorTransferPlan {
  const plan = tryReadOperatorPlan(authDir);
  if (!plan) throw new Error("unconfirmed_channel_transfer");
  return plan;
}
