// DeepSeek Harness as the plan's harness (graph @nks/nks-dev, node #15841): the person's headless
// profile under an overlay that switches off every row but the few a bare turn needs. The rows are
// read from the composed profile, so a plugin the person added is off too: tools, skills, project
// instructions, MCP, telemetry and the stored session all go with their rows.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { harnessHome, modelName, type PlanAdapter } from "./oracle-plan-adapter.ts";
import { PLAN_SYSTEM } from "./oracle-plan-prompt.ts";
import { type PlanShell } from "./oracle-plan-run.ts";

/** Observed on dsh 0.2.2-rc.1: without any of these the turn does not start. */
const KEPT = new Set([
  "timer",
  "llm",
  "session",
  "typert",
  "agent",
  "agent-default-model",
  "credentials",
  "llm-pi-ai",
  "llm-deepseek",
  "session-projection",
  "tools",
  "tool-executor-native",
  "system-prompt",
  "agent-loop",
  "headless-startup",
  "headless-runner",
]);

const home = (): ReturnType<typeof harnessHome> => harnessHome("DSH_HOME", ".dsh");
const homeEnv = (): Record<string, string> => ({ DSH_HOME: home().dir });

const profile = (shell: PlanShell): Promise<string | null> =>
  shell.exec({ file: "dsh", argv: ["--profile", "headless", "--dump-config"], env: homeEnv() });

const rowsOf = (dump: string): string[] =>
  [...dump.matchAll(/^- id: (.+)$/gm)].map((m) => unquoted(m[1]));

/** The composed row's own lines. */
const rowText = (dump: string, id: string): string =>
  dump.split(/^(?=- id: )/m).find((row) => row.startsWith(`- id: ${id}\n`)) ?? "";

const unquoted = (s: string): string => s.trim().replace(/^(['"])(.*)\1$/, "$2");

/** `baseURL` among the lines indented by exactly `depth`; undefined — not named there. */
const baseURL = (lines: string[], depth: number): string | undefined => {
  const at = lines.findIndex((l) => l.startsWith(`${" ".repeat(depth)}baseURL:`));
  if (at < 0) return undefined;
  const own = unquoted(lines[at].slice(depth + "baseURL:".length));
  // A long value or an expression goes on below: the whole of it is what the word is tied to.
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((l) => l.search(/\S/) <= depth);
  return [own, ...rest.slice(0, end < 0 ? rest.length : end).map((l) => l.trim())].join(" ").trim();
};

/** The address dsh takes from its own .env when the profile names none; that one line alone is read. */
function envAddress(name: string): string | undefined {
  try {
    const text = readFileSync(join(home().dir, ".env"), "utf8");
    const line = new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=(.*)$`, "m").exec(text);
    return line ? unquoted(line[1]) : undefined;
  } catch {
    return undefined;
  }
}

/** The provider's address in the composed profile; null — the profile has no such provider. */
function endpoint(dump: string, provider: string): string | null {
  const lines = rowText(dump, "llm-pi-ai").split("\n");
  const at = lines.findIndex(
    (l) => /^ {6}\S/.test(l) && unquoted(l.trim().slice(0, -1)) === provider,
  );
  if (at >= 0) {
    const rest = lines.slice(at + 1);
    const end = rest.findIndex((l) => /^ {0,6}\S/.test(l));
    return baseURL(end < 0 ? rest : rest.slice(0, end), 8) ?? "default";
  }
  const own = provider === "deepseek" && rowText(dump, "llm-deepseek");
  if (!own) return null;
  return baseURL(own.split("\n"), 4) ?? envAddress("DEEPSEEK_BASE_URL") ?? "default";
}

export const dshPlan: PlanAdapter = {
  provider: (model) => modelName(model)?.provider ?? null,
  async route(provider, shell) {
    const address = endpoint((await profile(shell)) ?? "", provider);
    // dsh shows no sign of a subscription: only the person's word stands for one.
    if (!address) return null;
    return {
      provider,
      home: home().named,
      via: "profile",
      endpoint: address,
      subscription: false,
    };
  },
  async ask(model, prompt, shell) {
    const name = modelName(model);
    const dump = name && (await profile(shell));
    if (!name || !dump) return null;
    const overlay = [
      ...rowsOf(dump)
        .filter((id) => !KEPT.has(id))
        .map((id) => ({ id, disabled: true })),
      {
        id: "agent-default-model",
        config: {
          provider: name.provider,
          model: name.id,
          ...(name.effort ? { reasoningEffort: name.effort } : {}),
        },
      },
      { id: "system-prompt", config: { personaPrefix: PLAN_SYSTEM } },
    ];
    // JSON is YAML, and dsh reads the overlay as YAML.
    const patch = shell.file("dsh-overlay.yml", JSON.stringify(overlay));
    return shell.exec({
      file: "dsh",
      argv: ["--profile", "headless", "--patch", patch],
      input: prompt,
      env: homeEnv(),
    });
  },
};
