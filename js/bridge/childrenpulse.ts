// A lead's pulse in its own tool reply (graph @nks/nks-dev, #14775): once per change of who stands
// in it, a line per unit; an empty or unchanged pulse says nothing. The daemon's tact takes it
// (orchestra-children.ts); a bridge with no daemon has none.
import { CHILDREN } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { scoped } from "../shared/scope.ts";
import { SERVICE_ID } from "../shared/serviceid.ts";
import { ownThread } from "./bbrun.ts";
import { CFG } from "./config.ts";
import { pulseOf, type Unit } from "./orchestra-children.ts";
import { statusCommand } from "./orchestra-default.ts";
import { standingAddresses } from "./places.ts";
import type { JsonRpcMessage } from "./types.ts";

const S = scoped(() => ({ told: "" }));
const SHOWN = 12;

export function pulseText(units: readonly Unit[]): string {
  const w = words(CHILDREN);
  const rows = units.slice(0, SHOWN).map((u) => `- ${w.unit(u)}`);
  const more = units.length - rows.length;
  return [
    w.head(),
    ...rows,
    ...(more > 0 ? [w.more(more)] : []),
    w.hand(),
    w.whole(statusCommand(CFG.authDir)),
  ].join("\n");
}

/** The reply with the pulse behind it when it changed since this session was last told. */
export function withPulse(msg: JsonRpcMessage, reply: JsonRpcMessage): JsonRpcMessage {
  if (msg.method !== "tools/call" || CFG.satellite) return reply;
  if (typeof msg.id === "string" && msg.id.startsWith(SERVICE_ID)) return reply;
  const content = reply.result?.content as { type: string; text?: string }[] | undefined;
  if (!Array.isArray(content)) return reply;
  const units = pulseOf({ thread: ownThread(), addresses: standingAddresses() });
  const now = units
    .map((u) => `${u.kind} ${u.id}`)
    .sort()
    .join("\n");
  if (now === S.told) return reply;
  S.told = now;
  if (now) content.push({ type: "text", text: pulseText(units) });
  return reply;
}
