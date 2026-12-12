// Unified dispatcher for downstream narrow mediators (graph @nks/nks-dev: #12953, #12979).
import { isOracleCall, runOracleCall } from "./oracle.ts";
import { isSecretaryCall, runSecretaryCall } from "./secretary.ts";
import { type JsonRpcMessage } from "./types.ts";

export const isMediatorCall = (msg: JsonRpcMessage): boolean =>
  isOracleCall(msg) || isSecretaryCall(msg);

export const runMediatorCall = (msg: JsonRpcMessage): Promise<JsonRpcMessage> =>
  isSecretaryCall(msg) ? runSecretaryCall(msg) : runOracleCall(msg);
