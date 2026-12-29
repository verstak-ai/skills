// The session's half of "who called" (graph @nks/nks-dev, #14523): the bridge keeps on this
// machine which bb thread — or none — holds a seat's address and when, and, for an invite the
// server accepted, that this thread made it. The tact reads it (orchestra-bb-parents.ts); nothing
// of it goes into the call itself.
import { tool } from "../delivery/index.ts";
import { ownThread } from "./bbrun.ts";
import { CFG } from "./config.ts";
import { noteAsk, noteHeld, noteLeft } from "./orchestra-bb-parents.ts";
import { shortRealm } from "./realms.ts";
import type { JsonRpcMessage } from "./types.ts";

export const seatHeld = (address: string | null): void => {
  if (address) noteHeld(CFG.authDir, address, ownThread());
};
export const seatLeft = (address: string | null | undefined): void => {
  if (address) noteLeft(CFG.authDir, address, ownThread());
};

/** A case by its number in the graph: 1317, #1317, №1317. */
const CASE_NO = /^[#№]?\s*([1-9]\d*)$/;

/** The roles an invite names: `#931`, a list of them in a string or an array. */
const kartasOf = (v: unknown): number[] =>
  (Array.isArray(v) ? v.map(String) : typeof v === "string" ? v.split(",") : [String(v ?? "")])
    .map((s) => Number(/^\s*#?(\d+)\s*$/.exec(s)?.[1]))
    .filter((n) => n > 0);

/** `addresses` — the session's seats. A case is its number in its graph, as the queue names it
 * (#15405); a call whose graph's rN is not known is judged by who held the address at its moment. */
export function noteInvite(
  msg: JsonRpcMessage,
  reply: JsonRpcMessage,
  addresses: readonly string[],
): void {
  const a = msg.params?.arguments ?? {};
  if (msg.params?.name !== tool("case") || a.action !== "invite") return;
  if (reply.error || reply.result?.isError) return;
  const room = CASE_NO.exec(String(a.room ?? "").trim())?.[1];
  const realm = shortRealm(a.realm);
  const kartas = kartasOf(a.karta);
  if (room && realm && kartas.length && addresses.length)
    noteAsk(CFG.authDir, addresses, ownThread(), room, kartas, realm);
}
