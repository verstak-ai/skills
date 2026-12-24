// The stages a harness's own half tells the bridge (graph @nks/nks-dev, node #14597): the plugin and
// the extension name theirs in initialize. A record of a stage nobody tells goes with the start — so
// a half older than its bridge loses no rule.
import type { Stage } from "../delivery/stages.ts";

const STAGES_CAPABILITY = "stages";
/** Told by a half that sees every tool call before it runs. */
export const CALL_STAGES: readonly Stage[] = ["branch", "edit", "push", "merge", "subagent"];
/** Told by the bridge itself, on its own tools. */
export const BRIDGE_STAGES: readonly Stage[] = ["start", "human", "finish"];

/** The client's words in its initialize: the stages its calls are told by. */
export const tellsStages = (calls: readonly Stage[] = CALL_STAGES) => ({
  [STAGES_CAPABILITY]: { calls },
});

/** The stages the client named; none — an older half or a harness without one. */
export function declaredStages(initParams: unknown): Stage[] {
  const p = initParams as { capabilities?: { experimental?: Record<string, unknown> } } | null;
  const named = p?.capabilities?.experimental?.[STAGES_CAPABILITY] as { calls?: unknown } | null;
  const calls = Array.isArray(named?.calls) ? (named.calls as unknown[]) : [];
  return CALL_STAGES.filter((s) => calls.includes(s));
}
