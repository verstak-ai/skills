// Codex as the plan's harness (graph @nks/nks-dev, node #15842): one ephemeral `codex exec` that
// reads neither the person's config nor its rules, hooks and plugins. codex-cli 0.180.0 still
// declares a code tool to the model, but its host is switched off, so a call to it fails closed;
// a turn that tried any tool gives no plan.
import { homedir } from "node:os";
import { join } from "node:path";

import { envOf } from "../shared/scope.ts";
import { bareModel, parsed, type PlanAdapter } from "./oracle-plan-adapter.ts";
import { PLAN_SYSTEM } from "./oracle-plan-prompt.ts";

const OFF = [
  "shell_tool",
  "unified_exec",
  "code_mode_host",
  "multi_agent",
  "apps",
  "plugins",
  "hooks",
  "goals",
  "image_generation",
  "browser_use",
  "computer_use",
  "sleep_tool",
  "tool_suggest",
];

const argv = (id: string, effort: string | null, system: string): string[] => [
  "exec",
  "--ephemeral",
  "--ignore-user-config",
  "--ignore-rules",
  "--skip-git-repo-check",
  "--sandbox",
  "read-only",
  "--json",
  "--model",
  id,
  ...(effort ? ["--effort", effort] : []),
  "--no-subagents",
  "--no-read-memories",
  "--web-search",
  "disabled",
  ...OFF.flatMap((name) => ["--disable", name]),
  ...[
    `approval_policy="never"`,
    `model_instructions_file=${JSON.stringify(system)}`,
    "skills.include_instructions=false",
    "include_environment_context=false",
    "project_doc_max_bytes=0",
  ].flatMap((pair) => ["-c", pair]),
  "-",
];

const home = (): Record<string, string> => ({
  CODEX_HOME: envOf("CODEX_HOME") || join(homedir(), ".codex"),
});

const SPOKEN = new Set(["agent_message", "reasoning", "error"]);

/** The last message of a completed turn that touched no tool. */
function spoken(out: string | null): string | null {
  let text: string | null = null;
  let done = false;
  for (const line of (out ?? "").split("\n")) {
    const row = parsed(line) as {
      type?: unknown;
      item?: { type?: unknown; text?: unknown };
    } | null;
    if (row?.type === "turn.completed") done = true;
    if (!row?.item) continue;
    if (!SPOKEN.has(String(row.item.type))) return null;
    if (row.item.type === "agent_message" && typeof row.item.text === "string")
      text = row.item.text;
  }
  return done ? text : null;
}

export const codexPlan: PlanAdapter = {
  provider: (model) => (bareModel(model) ? "openai" : null),
  async route(provider, shell) {
    if (provider !== "openai") return null;
    const status = { file: "codex", argv: ["login", "status"], env: home(), stderr: true };
    const via = /^Logged in using (.+?)(?: - .*)?$/m.exec((await shell.exec(status)) ?? "")?.[1];
    if (!via) return null;
    return { provider, via, endpoint: "default", subscription: via === "ChatGPT" };
  },
  async ask(model, prompt, shell) {
    const name = bareModel(model);
    if (!name) return null;
    const system = shell.file("codex-system.md", PLAN_SYSTEM);
    return spoken(
      await shell.exec({
        file: "codex",
        argv: argv(name.id, name.effort, system),
        input: prompt,
        env: home(),
      }),
    );
  },
};
