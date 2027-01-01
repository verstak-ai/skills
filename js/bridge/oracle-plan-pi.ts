// pi as the plan's harness (graph @nks/nks-dev, node #15812): one printed turn with no tools,
// extensions, skills, context files or saved session.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parseJsonc } from "../shared/jsonc.ts";
import {
  harnessHome,
  loginDue,
  modelName,
  parsed,
  type PlanAdapter,
} from "./oracle-plan-adapter.ts";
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

const home = (): ReturnType<typeof harnessHome> =>
  harnessHome("PI_CODING_AGENT_DIR", ".pi", "agent");
const agentDir = (): string => home().dir;

/** When the provider's sign-in ends: `auth check` calls an ended one ready too (pi 1.11.0). */
function loginEnd(provider: string): unknown {
  try {
    const list = JSON.parse(readFileSync(join(agentDir(), "auth.json"), "utf8")) as Record<
      string,
      { expires?: unknown }
    >;
    return list[provider].expires;
  } catch {
    return null;
  }
}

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
    const subscription = via === "oauth";
    const due = subscription ? loginDue(loginEnd(provider)) : null;
    return due ?? { provider, home: home().named, via, endpoint: address, subscription };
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
