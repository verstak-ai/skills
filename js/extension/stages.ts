// The rules of a stage before its first call in pi (graph @nks/nks-dev, nodes #14597, #14600): the
// extension asks its bridge about a shell command and an edit. A stop blocks the call with the rules
// for its reason; an edit's rules ride its result. pi has no subagent tool: that stage is not told,
// and its rules go with the start. No bridge or no answer — the call goes.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { method } from "../delivery/index.ts";
import type { Bridge } from "../shared/bridge-client.ts";
import { FIELDS_CAPABILITIES } from "../shared/fields.ts";
import { COMPACT_COUNTS } from "../shared/frame-format.ts";
import { CALL_STAGES, tellsStages } from "../shared/stagecan.ts";
import { stagesOfCall } from "../shared/stagejudge.ts";

const PI_STAGES = CALL_STAGES.filter((s) => s !== "subagent");
/** What the extension says of itself in the bridge's initialize. */
export const PI_CAPABILITIES = {
  experimental: {
    ...FIELDS_CAPABILITIES.experimental,
    ...COMPACT_COUNTS,
    ...tellsStages(PI_STAGES),
  },
};
const ASK_MS = 5_000;

export function setupStages(pi: ExtensionAPI, bridgeOf: () => Bridge | null): void {
  const ask = async (phase: "before" | "after", tool: string, raw: unknown, ctx: unknown) => {
    const input = (raw ?? {}) as Record<string, unknown>;
    const told = stagesOfCall(tool, input, null);
    const bridge = bridgeOf();
    if (!bridge || !told.length || (phase === "after" && told[0] !== "edit")) return null;
    const cwd = (ctx as { cwd?: unknown } | null)?.cwd ?? process.cwd();
    const asked = { tool, input: { command: input.command }, cwd, phase };
    const got = (await bridge
      .request(method("stage"), asked, { timeoutMs: ASK_MS })
      .catch(() => null)) as { text?: unknown; halt?: unknown } | null;
    return typeof got?.text === "string" && got.text ? { text: got.text, halt: !!got.halt } : null;
  };
  // What was given went with the compacted context: the bridge begins its count anew (#14817).
  pi.on("session_compact", async () => {
    const asked = { phase: "forget" };
    await bridgeOf()
      ?.request(method("stage"), asked, { timeoutMs: ASK_MS })
      .catch(() => {});
  });
  pi.on("tool_call", async (event, ctx) => {
    const got = await ask("before", String(event?.toolName ?? ""), event?.input, ctx);
    if (got?.halt) return { block: true, reason: got.text };
  });
  pi.on("tool_result", async (event, ctx) => {
    if (event?.isError) return;
    const got = await ask("after", String(event?.toolName ?? ""), event?.input, ctx);
    if (!got) return;
    return { content: [...(event.content ?? []), { type: "text" as const, text: got.text }] };
  });
}
