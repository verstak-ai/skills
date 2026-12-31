// The registry of harnesses that can plan (graph @nks/nks-dev, node #15812): equal entries, tried in
// this order after the calling session's own. A new harness is a new entry; the core stays as it is.
// Antigravity has none: agy 1.6.6 has no switch for its tools and keeps every conversation.
import { isCodexClient, OPENCODE_CLIENT, PI_CLIENT } from "../shared/clients.ts";
import { type PlanAdapter } from "./oracle-plan-adapter.ts";
import { claudePlan } from "./oracle-plan-claude.ts";
import { codexPlan } from "./oracle-plan-codex.ts";
import { type PlanHarness } from "./oracle-plan-consent.ts";
import { dshPlan } from "./oracle-plan-dsh.ts";
import { opencodePlan } from "./oracle-plan-opencode.ts";
import { piPlan } from "./oracle-plan-pi.ts";

export const PLAN_ADAPTERS: Record<PlanHarness, PlanAdapter> = {
  opencode: opencodePlan,
  codex: codexPlan,
  dsh: dshPlan,
  pi: piPlan,
  claude: claudePlan,
};

/** The registry's name of the harness that shook hands; null — it has no entry. */
export function callingHarness(client: string): PlanHarness | null {
  if (client === OPENCODE_CLIENT) return "opencode";
  if (client === PI_CLIENT) return "pi";
  if (isCodexClient(client)) return "codex";
  if (/^dsh\b/i.test(client)) return "dsh";
  return /claude/i.test(client) ? "claude" : null;
}
