// The bridge's graph oracle tool definition as the harness sees it in tools/list
// (graph @nks/nks-dev, nodes #672, #12951, #12953, #12972, #12984): the public form of the call —
// intention, text, provenance (#15557) — for the connected local engine, and the public fields
// narrow.ts lays over the server's own list of either form.
import { ORACLE_WORDS, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { type JsonRpcMessage } from "./types.ts";

export const ORACLE_TOOL_NAME = tool("oracle");

/** The public fields in the order of node #15557: purpose, material, origin. */
export const ORACLE_PUBLIC_FIELDS = ["intention", "text", "provenance"] as const;

export type OraclePublicField = (typeof ORACLE_PUBLIC_FIELDS)[number];

type Field = { type: string; description: string };

/** The three questions of node #15557, verbatim, as the harness reads them. */
export const oraclePublicFields = (): Record<OraclePublicField, Field> => {
  const w = words(ORACLE_WORDS);
  return {
    intention: { type: "string", description: w.intention() },
    text: { type: "string", description: w.text() },
    provenance: { type: "string", description: w.provenance() },
  };
};

export const oracleTool = () => {
  const w = words(ORACLE_WORDS);
  return {
    name: ORACLE_TOOL_NAME,
    description: w.description(),
    inputSchema: {
      type: "object",
      properties: {
        ...oraclePublicFields(),
        realm: { type: "string", description: w.realm() },
        show_refs: { type: "boolean", description: w.showRefs() },
      },
      required: [...ORACLE_PUBLIC_FIELDS],
    },
  };
};

export const isOracleCall = (msg: JsonRpcMessage): boolean =>
  msg?.method === "tools/call" && msg.params?.name === ORACLE_TOOL_NAME;
