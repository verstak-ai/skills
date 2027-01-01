// Claude Code as the plan's harness (graph @nks/nks-dev, nodes #15812, #12900): one printed turn
// with no tools, MCP servers, customizations or saved session. The person's text goes by stdin
// alone — an argument is seen by every process of the machine.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import {
  bareModel,
  harnessHome,
  loginDue,
  parsed,
  type PlanAdapter,
} from "./oracle-plan-adapter.ts";
import { PLAN_SYSTEM } from "./oracle-plan-prompt.ts";
import { type PlanShell } from "./oracle-plan-run.ts";

const home = (): ReturnType<typeof harnessHome> => harnessHome("CLAUDE_CONFIG_DIR", ".claude");

/** The sign-in lying as a file; null — none there. */
function fileLogin(): { expiresAt?: unknown } | null {
  try {
    const row = JSON.parse(readFileSync(join(home().dir, ".credentials.json"), "utf8")) as {
      claudeAiOauth?: { expiresAt?: unknown };
    } | null;
    return row?.claudeAiOauth ?? null;
  } catch {
    return null;
  }
}

/**
 * A sign-in kept as a file goes to the launch as a copy of its own (#15895), never as the person's
 * directory: their settings and .claude.json there can turn the text to an address `auth status`
 * does not tell of (observed on 2.1.355). The copy has no refresh token, so a launch cut short
 * cannot leave the person signed out (#15896). null — the session's own home has no such file, and
 * the launch would find the usual home's sign-in instead.
 */
function signIn(shell: PlanShell): Record<string, string> | null {
  const login = fileLogin();
  if (!login) return home().named ? null : {};
  const claudeAiOauth = { ...login, refreshToken: undefined };
  const path = shell.file(".credentials.json", JSON.stringify({ claudeAiOauth }));
  return { CLAUDE_CONFIG_DIR: dirname(path) };
}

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
    const env = signIn(shell);
    if (!env) return null;
    const said = parsed(await shell.exec({ file: "claude", argv: ["auth", "status"], env })) as {
      loggedIn?: unknown;
      authMethod?: unknown;
      apiProvider?: unknown;
    } | null;
    if (said?.loggedIn !== true) return null;
    const via = String(said.authMethod);
    const endpoint = said.apiProvider === "firstParty" ? "default" : String(said.apiProvider);
    const subscription = via === "claude.ai";
    // A sign-in in the keychain does not show its end: that launch is not held back.
    const login = subscription ? fileLogin() : null;
    const due = login ? loginDue(login.expiresAt) : null;
    return due ?? { provider, home: home().named, via, endpoint, subscription };
  },
  async ask(model, prompt, shell) {
    const name = bareModel(model);
    const env = signIn(shell);
    if (!name || !env) return null;
    const out = await shell.exec({
      file: "claude",
      argv: argv(name.id, name.effort),
      input: prompt,
      env,
    });
    const row = parsed(out) as Record<string, unknown> | null;
    const clean = row?.type === "result" && row.is_error === false;
    return clean && typeof row.result === "string" ? row.result : null;
  },
};
