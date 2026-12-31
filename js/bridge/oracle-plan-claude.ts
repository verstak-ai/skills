// Claude Code as the plan's harness (graph @nks/nks-dev, nodes #15812, #12900): one printed turn
// with no tools, MCP servers, customizations or saved session. The person's text goes by stdin
// alone — an argument is seen by every process of the machine.
import { bareModel, parsed, type PlanAdapter } from "./oracle-plan-adapter.ts";
import { PLAN_SYSTEM } from "./oracle-plan-prompt.ts";

const argv = (id: string, effort: string | null): string[] => [
  "-p",
  "--output-format",
  "json",
  "--model",
  id,
  ...(effort ? ["--effort", effort] : []),
  "--tools",
  "",
  "--strict-mcp-config",
  "--safe-mode",
  "--no-session-persistence",
  "--permission-mode",
  "dontAsk",
  "--system-prompt",
  PLAN_SYSTEM,
];

export const claudePlan: PlanAdapter = {
  provider: (model) => (bareModel(model) ? "anthropic" : null),
  async route(provider, shell) {
    if (provider !== "anthropic") return null;
    const said = parsed(await shell.exec({ file: "claude", argv: ["auth", "status"] })) as {
      loggedIn?: unknown;
      authMethod?: unknown;
      apiProvider?: unknown;
    } | null;
    if (said?.loggedIn !== true) return null;
    const via = String(said.authMethod);
    const endpoint = said.apiProvider === "firstParty" ? "default" : String(said.apiProvider);
    return { provider, via, endpoint, subscription: via === "claude.ai" };
  },
  async ask(model, prompt, shell) {
    const name = bareModel(model);
    if (!name) return null;
    const out = await shell.exec({
      file: "claude",
      argv: argv(name.id, name.effort),
      input: prompt,
    });
    const row = parsed(out) as Record<string, unknown> | null;
    const clean = row?.type === "result" && row.is_error === false;
    return clean && typeof row.result === "string" ? row.result : null;
  },
};
