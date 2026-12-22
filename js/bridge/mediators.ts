// Unified dispatcher for downstream narrow mediators (graph @nks/nks-dev: #12953, #12979).
import {
  MediatorNotEstablished,
  notEstablishedReply,
  stampMediatorKey,
} from "./mediator-outcome.ts";
import { isOracleCall, runOracleCall } from "./oracle.ts";
import { extractInternalClientHints } from "./oracle-context.ts";
import { isSecretaryCall, runSecretaryCall } from "./secretary.ts";
import { oracleFirstTail } from "./standtail.ts";
import { type JsonRpcMessage } from "./types.ts";

export const isMediatorCall = (msg: JsonRpcMessage): boolean =>
  isOracleCall(msg) || isSecretaryCall(msg);

export const runMediatorCall = async (msg: JsonRpcMessage): Promise<JsonRpcMessage> => {
  // One key for the call, carried by every resend of it (mediator-outcome.ts, #13545).
  stampMediatorKey(msg);
  try {
    if (isSecretaryCall(msg)) return await runSecretaryCall(msg);
    const raw = (msg.params?.arguments ?? {}) as Record<string, unknown>;
    const hints = extractInternalClientHints(raw.client_context);
    return withFirstTail(await runOracleCall(msg), hints.cwd);
  } catch (e) {
    if (e instanceof MediatorNotEstablished) return notEstablishedReply(msg.id, e);
    throw e;
  }
};

/** A narrow session's first oracle answer carries the human's rules and ways once (#13150). */
async function withFirstTail(reply: JsonRpcMessage, argCwd?: string): Promise<JsonRpcMessage> {
  const result = reply.result as { isError?: boolean; content?: unknown[] } | undefined;
  if (!result || result.isError || !Array.isArray(result.content)) return reply;
  const tail = await oracleFirstTail(argCwd).catch(() => [] as string[]);
  if (!tail.length) return reply;
  const content = [...result.content, { type: "text", text: tail.join("\n\n") }];
  return { ...reply, result: { ...result, content } };
}
