// The bridge's agent-secretary tool definition (wire name: `<prefix>collab`) as the harness sees it
// under narrow mediator capabilities (graph @nks/nks-dev, nodes #12978–#12987).
import { SECRETARY_WORDS, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { type JsonRpcMessage } from "./types.ts";

export const COLLAB_TOOL_NAME = tool("collab");
export const SECRETARY_TOOL_NAME = COLLAB_TOOL_NAME;
const LEGACY_SECRETARY_TOOL_NAME = tool("secretary");

const str = (description: string) => ({ type: "string", description });

export const secretaryTool = () => {
  const w = words(SECRETARY_WORDS);
  return {
    name: COLLAB_TOOL_NAME,
    description: w.description(),
    inputSchema: {
      type: "object",
      properties: {
        what: str(w.what()),
        why: str(w.why()),
        provenance: str(w.provenance()),
        realm: str(w.realm()),
        room: str(w.room()),
        show_refs: { type: "boolean", description: w.showRefs() },
      },
      required: ["what"],
    },
  };
};

export const isSecretaryCall = (msg: JsonRpcMessage): boolean =>
  msg?.method === "tools/call" &&
  (msg.params?.name === COLLAB_TOOL_NAME || msg.params?.name === LEGACY_SECRETARY_TOOL_NAME);
