import { type JsonRpcMessage } from "./types.ts";

export const oracleErr = (id: JsonRpcMessage["id"], text: string): JsonRpcMessage => ({
  jsonrpc: "2.0",
  id,
  result: { isError: true, content: [{ type: "text", text }] },
});
