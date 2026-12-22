// Graph raw v1 read/write transport for local oracle-engine (graph @nks/nks-dev: #13312, #13322, #13357, #13368).
import { MIND_FENCE, tool, TOOL_PREFIX } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { callTool } from "./call.ts";
import {
  type ActorTier,
  hasCompanionSliceAttr,
  isMindRealm,
  targetsExistingCompanionNode,
} from "./mind-fence.ts";
import type { BatchWriteAction, Json, RawGraphTransport } from "./oracle-engine-api.d.mts";

const READ_OPS = new Set(["look", "search", "semantic_search", "orient"]);
const BATCH_ACTIONS = new Set<BatchWriteAction>([
  "add_phenomenon",
  "add_kriya",
  "add_vimarsha",
  "add_karta",
  "add_holon",
  "add_bianhua",
  "arrow_link",
  "arrow_update",
  "arrow_delete",
  "arrow_reconnect",
  "update_node",
  "delete_node",
]);

const isBatchOp = (v: unknown): boolean => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const row = v as { action?: unknown; params?: unknown };
  return (
    typeof row.action === "string" &&
    BATCH_ACTIONS.has(row.action as BatchWriteAction) &&
    Boolean(row.params) &&
    typeof row.params === "object" &&
    !Array.isArray(row.params)
  );
};

export function engineGraphTransport(opts?: {
  allowWrite?: boolean;
  actorTier?: ActorTier;
}): RawGraphTransport {
  const prefix = TOOL_PREFIX.replace(/_$/, "");
  const header = `X-${prefix.charAt(0).toUpperCase()}${prefix.slice(1)}-Raw-Data`;
  const allowWrite = opts?.allowWrite ?? true;
  const actorTier = opts?.actorTier;
  const transport: RawGraphTransport = {
    async read({ op, args }, signal) {
      if (!READ_OPS.has(op)) throw new Error(`unsupported graph operation: ${op}`);
      signal.throwIfAborted();
      const answer = await callTool(tool(op), args, { [header]: "v1" }, signal);
      signal.throwIfAborted();
      return {
        ...(answer.structured !== undefined
          ? { structuredContent: answer.structured as Json }
          : {}),
        ...(answer.isError ? { isError: true } : {}),
      };
    },
  };
  if (!allowWrite) return transport;
  return {
    ...transport,
    async write({ op, args }, signal) {
      if (op !== "batch") throw new Error(`unsupported graph write operation: ${String(op)}`);
      if (
        !args ||
        typeof args.realm !== "string" ||
        !args.realm.trim() ||
        typeof args.reasoning !== "string" ||
        !Array.isArray(args.operations) ||
        args.operations.length === 0 ||
        !args.operations.every(isBatchOp)
      ) {
        throw new Error("invalid batch write payload");
      }
      signal.throwIfAborted();
      const batchTool = tool("batch");
      const realm = args.realm.trim();
      const payload = args as Record<string, unknown>;
      const mind = await isMindRealm(realm);
      if (mind && actorTier && actorTier !== "root") {
        throw new Error(words(MIND_FENCE).guardOracle(batchTool, actorTier));
      }
      if (
        mind &&
        (hasCompanionSliceAttr(payload) ||
          (await targetsExistingCompanionNode(realm, batchTool, payload)))
      ) {
        throw new Error(words(MIND_FENCE).refuseCompanionPromptWrite(batchTool));
      }
      signal.throwIfAborted();
      const answer = await callTool(batchTool, payload, { [header]: "v1" }, signal);
      signal.throwIfAborted();
      return {
        ...(answer.structured !== undefined
          ? { structuredContent: answer.structured as Json }
          : {}),
        ...(answer.isError ? { isError: true } : {}),
      };
    },
  };
}
