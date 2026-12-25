// Raw seat requests carry the same optional fields as stand (#15084, graph @nks/nks-dev).
import { structuredOf } from "./fields.ts";
import { settleMark } from "./personmark.ts";
import { refusalOf } from "./refusal.ts";
import { settleSecretary } from "./secretary-seat.ts";
import { log } from "./streams.ts";
import type { JsonRpcMessage } from "./types.ts";

export function retrySeatFields(
  args: Record<string, unknown>,
  reply: JsonRpcMessage,
  text: string,
): boolean {
  const ok = !reply.error && !reply.result?.isError;
  const rule = refusalOf(reply)?.rule;
  if (args.action === "register" && settleSecretary(args, ok, structuredOf(reply), text, rule))
    return true;
  if (!settleMark(args, ok, rule, text)) return false;
  log("register refused by its person_said_at — registering again once without it");
  return true;
}
