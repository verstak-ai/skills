// The stages a harness's own half tells the bridge (graph @nks/nks-dev, node #14597): the plugin and
// the extension name theirs in initialize. A record of a stage nobody tells goes with the start — so
// a half older than its bridge loses no rule.
import type { Stage } from "../delivery/stages.ts";

const STAGES_CAPABILITY = "stages";
/** Told by a half that sees every tool call before it runs. */
export const CALL_STAGES: readonly Stage[] = ["branch", "edit", "push", "merge", "subagent"];
/** Told by the bridge itself, on its own tools. */
export const BRIDGE_STAGES: readonly Stage[] = ["start", "human", "finish"];

/**
 * The client's words in its initialize: the stages its calls are told by, and whether it keeps the
 * start's records before the agent itself, in every request — the bridge then queues them nowhere.
 */
export const tellsStages = (calls: readonly Stage[] = CALL_STAGES, start?: "kept") => ({
  [STAGES_CAPABILITY]: { calls, ...(start ? { start } : {}) },
});

function toldBy(initParams: unknown): { calls?: unknown; start?: unknown } | null {
  const p = initParams as { capabilities?: { experimental?: Record<string, unknown> } } | null;
  return (p?.capabilities?.experimental?.[STAGES_CAPABILITY] ?? null) as ReturnType<typeof toldBy>;
}

export const holdsStart = (initParams: unknown): boolean => toldBy(initParams)?.start === "kept";

/** The stages the client named; none — an older half or a harness without one. */
export function declaredStages(initParams: unknown): Stage[] {
  const named = toldBy(initParams);
  const calls = Array.isArray(named?.calls) ? (named.calls as unknown[]) : [];
  return CALL_STAGES.filter((s) => calls.includes(s));
}
