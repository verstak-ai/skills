// The bridge's graph oracle tool definition as the harness sees it in tools/list
// when the oracle capability is active (graph @nks/nks-dev, nodes #672, #12951, #12953, #12972, #12984).
import { ORACLE_WORDS, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { type JsonRpcMessage } from "./types.ts";

export const ORACLE_TOOL_NAME = tool("oracle");

const str = (description: string) => ({ type: "string", description });

export const oracleTool = () => {
  const w = words(ORACLE_WORDS);
  return {
    name: ORACLE_TOOL_NAME,
    description: w.description(),
    inputSchema: {
      type: "object",
      properties: {
        what: str(w.what()),
        why: str(w.why()),
        provenance: str(w.provenance()),
        realm: str(w.realm()),
        show_refs: { type: "boolean", description: w.showRefs() },
      },
      required: ["what", "why", "provenance"],
    },
  };
};

export const isOracleCall = (msg: JsonRpcMessage): boolean =>
  msg?.method === "tools/call" && msg.params?.name === ORACLE_TOOL_NAME;
