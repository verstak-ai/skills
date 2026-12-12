// Words of the stand tool's answer in the session language (graph @nks/nks-dev, node #6080).
import {
  BOARD_HEADER,
  LANGS,
  STAND,
  STAND_MISS,
  type StandWords,
  tool,
} from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { normKarta } from "../shared/seat.ts";
import type { StatusMiss } from "./status.ts";
import type { JsonRpcMessage } from "./types.ts";

export const sw = (): StandWords => words(STAND);
export const isStandCall = (msg: JsonRpcMessage): boolean =>
  msg?.method === "tools/call" && msg?.params?.name === tool("stand");
export const standRealm = (msg: JsonRpcMessage): string =>
  typeof msg.params?.arguments?.realm === "string" ? msg.params.arguments.realm.trim() : "";
export function badStandAction(msg: JsonRpcMessage): JsonRpcMessage | null {
  const args = msg.params?.arguments ?? {};
  const role = normKarta(args.karta);
  const text = Object.hasOwn(args, "action")
    ? sw().badAction()
    : role && !/^\d+$/.test(role) && !["agent", "me", "realm-owner"].includes(role)
      ? sw().badRole()
      : "";
  return text
    ? { jsonrpc: "2.0", id: msg.id, result: { isError: true, content: [{ type: "text", text }] } }
    : null;
}
export function guardStand(
  msg: JsonRpcMessage,
  run: () => Promise<JsonRpcMessage>,
): Promise<JsonRpcMessage> {
  const bad = badStandAction(msg);
  return bad ? Promise.resolve(bad) : run();
}

/** The board header in the session language, then in the layer's other languages. */
export function boardHeaders(): [string, string] {
  const own = words(BOARD_HEADER);
  return [
    own,
    LANGS.filter((l) => BOARD_HEADER[l] !== own)
      .map((l) => BOARD_HEADER[l])
      .join(", "),
  ];
}

/** Why a status call without karta did not become a busy line alone — the one real reason. */
function missWord(m: StatusMiss, of?: string): string {
  const w = words(STAND_MISS);
  switch (m.why) {
    case "none":
      return w.none();
    case "args":
      return w.args(m.args.join(", "));
    case "name":
      return w.name(m.asked, m.held);
    case "satellite":
      return w.satellite(of ?? "?");
    case "cwd":
      return w.cwd(m.cwd);
    case "parked":
      return w.parked();
    case "elsewhere":
      return w.elsewhere();
  }
}

/** miss — why a status call without karta was not a busy line (status.ts); null — no status. */
export const needRealmKarta = (miss: StatusMiss | null, of?: string): string =>
  sw().needRealmKarta(miss ? ` ${missWord(miss, of)}` : "");
