// pi as the plan's harness (graph @nks/nks-dev, node #15812): one printed turn with no tools,
// extensions, skills, context files or saved session.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { parseJsonc } from "../shared/jsonc.ts";
import { envOf } from "../shared/scope.ts";
import { modelName, parsed, type PlanAdapter } from "./oracle-plan-adapter.ts";
import { PLAN_SYSTEM } from "./oracle-plan-prompt.ts";

const BARE = [
  "--no-session",
  "--no-tools",
  "--no-extensions",
  "--no-mcp",
  "--no-skills",
  "--no-prompt-templates",
  "--no-themes",
  "--no-context-files",
  "--no-approve",
  "--offline",
];

const agentDir = (): string => envOf("PI_CODING_AGENT_DIR") || join(homedir(), ".pi", "agent");

/** The provider's address where the person changed it in pi's own list; null — it cannot be read. */
function endpoint(provider: string): string | null {
  const path = join(agentDir(), "models.json");
  if (!existsSync(path)) return "default";
  try {
    const list = parseJsonc(readFileSync(path, "utf8")) as {
      providers?: Record<string, { baseUrl?: unknown }>;
    } | null;
    const url = list?.providers?.[provider]?.baseUrl;
    return url === undefined ? "default" : String(url);
  } catch {
    return null;
  }
}

export const piPlan: PlanAdapter = {
  provider: (model) => modelName(model)?.provider ?? null,
  async route(provider, shell) {
    const said = parsed(
      await shell.exec({
        file: "pi",
        argv: ["auth", "check", "--provider", provider, "--json", "--no-refresh"],
        env: { PI_CODING_AGENT_DIR: agentDir() },
      }),
    ) as { status?: unknown; authType?: unknown } | null;
    const address = endpoint(provider);
    if (said?.status !== "ready" || address === null) return null;
    const via = String(said.authType);
    return { provider, via, endpoint: address, subscription: via === "oauth" };
  },
  async ask(model, prompt, shell) {
    const name = modelName(model);
    if (!name) return null;
    return shell.exec({
      file: "pi",
      argv: [
        "-p",
        "--mode",
        "text",
        "--model",
        `${name.provider}/${name.id}`,
        ...(name.effort ? ["--thinking", name.effort] : []),
        ...BARE,
        "--system-prompt",
        PLAN_SYSTEM,
      ],
      input: prompt,
      env: { PI_CODING_AGENT_DIR: agentDir() },
    });
  },
};
