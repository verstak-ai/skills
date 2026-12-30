// Unified dispatcher for downstream narrow mediators (graph @nks/nks-dev: #12953, #12979).
import { withPulse } from "./childrenpulse.ts";
import { withHiddenToolsNote } from "./mediator-hidden.ts";
import {
  MediatorNotEstablished,
  notEstablishedReply,
  stampMediatorKey,
} from "./mediator-outcome.ts";
import { noteMediatorAnswered } from "./mediator-quota.ts";
import { isOracleCall, runOracleCall } from "./oracle.ts";
import { extractInternalClientHints } from "./oracle-context.ts";
import { isSecretaryCall, runSecretaryCall } from "./secretary.ts";
import { startWithOracle, withWaiting } from "./stagegate.ts";
import { type JsonRpcMessage } from "./types.ts";

export const isMediatorCall = (msg: JsonRpcMessage): boolean =>
  isOracleCall(msg) || isSecretaryCall(msg);

export const runMediatorCall = async (msg: JsonRpcMessage): Promise<JsonRpcMessage> => {
  // One key for the call, carried by every resend of it (mediator-outcome.ts, #13545).
  const refused = stampMediatorKey(msg);
  if (refused) return refused;
  try {
    if (isSecretaryCall(msg))
      return withPulse(
        msg,
        await withWaiting(msg, settled("secretary", await runSecretaryCall(msg))),
      );
    const raw = (msg.params?.arguments ?? {}) as Record<string, unknown>;
    const hints = extractInternalClientHints(raw.client_context);
    return withPulse(
      msg,
      await withStart(msg, settled("oracle", await runOracleCall(msg)), hints.cwd),
    );
  } catch (e) {
    if (e instanceof MediatorNotEstablished) return notEstablishedReply(msg.id, e);
    throw e;
  }
};

/** An answer ends the mediator's pause; a refusal is checked for tools hidden here. */
function settled(kind: "oracle" | "secretary", reply: JsonRpcMessage): JsonRpcMessage {
  if (reply.result && !reply.result.isError) noteMediatorAnswered(kind);
  return withHiddenToolsNote(reply);
}

/** A narrow session's first oracle answer carries the start's rules, the next ones what is left. */
function withStart(
  msg: JsonRpcMessage,
  reply: JsonRpcMessage,
  cwd?: string,
): Promise<JsonRpcMessage> {
  if (reply.error || reply.result?.isError) return Promise.resolve(reply);
  startWithOracle();
  return withWaiting(msg, reply, cwd);
}
