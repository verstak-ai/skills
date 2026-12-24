// Daemon-delegated lifecycle hook for Codex CLI ($CODEX_HOME/hooks.json; graph @nks/nks-dev,
// nodes #12926, #12932 — observed on codex-cli 0.153.4): evaluates SessionStart, PreToolUse,
// PostToolUse and Stop via the machine daemon with local fallback, and merges into hooks.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, normalize, relative, sep } from "node:path";

import {
  BRIDGE_FILE,
  BRIDGE_SKILL,
  envName,
  HOME_BRIDGE_FILE,
  HOME_DIR,
  PLUGIN_NAME,
} from "../delivery/index.ts";
import { hookClientCapabilities } from "../shared/dev-oracle.ts";
import { evaluateLifecycleHook } from "../shared/lifecycle-hook.ts";
import { isDelegatedHookPayload } from "../shared/memory-hook-spawn.ts";
import type { SeamLifecycleHookRequest } from "../shared/seam.ts";
import { seamSocketPath } from "../shared/seam-entrance.ts";
import { sendHook } from "../shared/seam-hook-client.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { lostWord } from "../shared/turnend.ts";
import { VERSION } from "../shared/version.ts";
import { ancestors } from "./sessionname.ts";
import { lastTurn } from "./turnread.ts";

const TIMEOUT_MS = Number(process.env[envName("SESSION_HOOK_TIMEOUT_MS")]) || 300;
const HOOK_BUILD = `v${VERSION}+codex-hook`;
const SHELL_TOOLS = new Set(["Bash", "bash", "shell", "exec_command", "shell_command"]);

interface HookInput {
  hook_event_name?: unknown;
  source?: unknown;
  cwd?: unknown;
  prompt?: unknown;
  tool_name?: unknown;
  tool_input?: Record<string, unknown>;
  tool_response?: unknown;
  transcript_path?: unknown;
  stop_hook_active?: unknown;
  session_id?: unknown;
  agent_id?: unknown;
}

function readInput(): HookInput {
  try {
    if (!process.stdin.isTTY) return (JSON.parse(readFileSync(0, "utf8")) as HookInput) ?? {};
  } catch {}
  return {};
}

function shellOutput(r: unknown): { output: string; exit: number | null } {
  if (!r || typeof r !== "object") return { output: String(r ?? ""), exit: null };
  const o = r as { stdout?: unknown; stderr?: unknown; output?: unknown; exit_code?: unknown };
  const output =
    o.output !== undefined
      ? String(o.output)
      : `${String(o.stdout ?? "")}\n${String(o.stderr ?? "")}`;
  return { output, exit: typeof o.exit_code === "number" ? o.exit_code : null };
}

function shellCommandOf(input: Record<string, unknown> | undefined): string {
  if (!input) return "";
  if (typeof input.command === "string") return input.command;
  if (Array.isArray(input.command)) return input.command.map(String).join(" ");
  return typeof input.cmd === "string" ? input.cmd : "";
}

export const CODEX_SESSION_END_MAX_TIMEOUT_SEC = 3;

function hookTimeoutSec(event: string): number {
  return event === "SessionEnd" ? CODEX_SESSION_END_MAX_TIMEOUT_SEC : 10;
}

export function installCodexHooks(codexHome: string, bridgePath: string): string {
  mkdirSync(codexHome, { recursive: true });
  const file = join(codexHome, "hooks.json");
  const parsed = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as unknown) : null;
  const doc = (parsed && typeof parsed === "object" ? parsed : {}) as {
    hooks?: Record<string, unknown[]>;
  };
  const hooks = (doc.hooks && typeof doc.hooks === "object" ? doc.hooks : {}) as Record<
    string,
    unknown[]
  >;
  doc.hooks = hooks;
  const cmd = `node "${bridgePath}" codex-hook`;
  const isOwnCommand = (command: unknown): boolean => {
    if (command === cmd) return true;
    if (typeof command !== "string") return false;
    const match = /^node\s+(?:"([^"]+)"|'([^']+)'|([^\s"'\\]+))\s+codex-hook\s*$/.exec(command);
    if (!match) return false;
    const path = normalize(match[1] || match[2] || match[3]);
    if (path === normalize(bridgePath) || path === join(homedir(), HOME_DIR, HOME_BRIDGE_FILE))
      return true;
    const parts = relative(join(codexHome, "plugins", "cache"), path).split(sep);
    return (
      parts.length === 7 &&
      !!parts[0] &&
      parts[0] !== ".." &&
      parts[1] === PLUGIN_NAME &&
      !!parts[2] &&
      parts[2] !== ".." &&
      ["skills", BRIDGE_SKILL, "scripts", BRIDGE_FILE].every((part, i) => parts[i + 3] === part)
    );
  };
  for (const ev of ["SessionStart", "PreToolUse", "PostToolUse", "Stop", "SessionEnd"] as const) {
    const list = Array.isArray(hooks[ev]) ? hooks[ev] : [];
    let present = false;
    for (const entry of list) {
      if (!entry || typeof entry !== "object") continue;
      const group = entry as { hooks?: { command?: unknown; timeout?: unknown }[] };
      if (!Array.isArray(group.hooks)) continue;
      for (const h of group.hooks) {
        if (!isOwnCommand(h?.command)) continue;
        present = true;
        h.command = cmd;
        if (
          ev === "SessionEnd" &&
          (typeof h.timeout !== "number" || h.timeout > CODEX_SESSION_END_MAX_TIMEOUT_SEC)
        )
          h.timeout = CODEX_SESSION_END_MAX_TIMEOUT_SEC;
      }
    }
    if (!present && ev !== "SessionEnd") {
      list.push({ hooks: [{ type: "command", command: cmd, timeout: hookTimeoutSec(ev) }] });
    }
    if (ev !== "SessionEnd" || Array.isArray(hooks[ev])) hooks[ev] = list;
  }
  writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
  return file;
}

export async function runCodexHook(argv: string[]): Promise<void> {
  if (argv.includes("--install")) {
    const idx = argv.indexOf("--codex-home");
    const home = (idx >= 0 && argv[idx + 1]) || process.env.CODEX_HOME || join(homedir(), ".codex");
    const written = installCodexHooks(home, join(homedir(), HOME_DIR, HOME_BRIDGE_FILE));
    process.stdout.write(`${JSON.stringify({ installed: written })}\n`);
    return;
  }
  try {
    const input = readInput();
    const raw = typeof input.hook_event_name === "string" ? input.hook_event_name : "SessionStart";
    const event: SeamLifecycleHookRequest["event"] =
      raw === "PreToolUse" ||
      raw === "UserPromptSubmit" ||
      raw === "PostToolUse" ||
      raw === "Stop" ||
      raw === "SessionEnd"
        ? raw
        : "SessionStart";
    const dir = typeof input.cwd === "string" && input.cwd ? input.cwd : process.cwd();
    const authDir = authDirFromEnv();
    const toolName = typeof input.tool_name === "string" ? input.tool_name : "";
    const cmd = shellCommandOf(input.tool_input);
    const lang = process.env[envName("BRIDGE_LANG")];
    const userPrompt = typeof input.prompt === "string" ? input.prompt : undefined;
    const transcriptPath =
      typeof input.transcript_path === "string" ? input.transcript_path : undefined;
    const capabilities = hookClientCapabilities(dir, authDir);
    const delegated = isDelegatedHookPayload({ cwd: dir, userPrompt, transcriptPath });
    const req: SeamLifecycleHookRequest = {
      harness: "codex",
      event,
      cwd: dir,
      source: typeof input.source === "string" ? input.source : "startup",
      ...(event !== "Stop" && event !== "SessionEnd" ? { ancestors: ancestors() } : {}),
      ...(input.agent_id ? {} : { stages: true }),
      ...(typeof input.session_id === "string" ? { session_id: input.session_id } : {}),
      ...(lang ? { lang } : {}),
      ...(userPrompt !== undefined ? { user_prompt: userPrompt } : {}),
      ...(toolName ? { tool_name: toolName } : {}),
      ...(input.tool_input && typeof input.tool_input === "object"
        ? { tool_input: input.tool_input }
        : {}),
      ...(event === "PostToolUse" && (SHELL_TOOLS.has(toolName) || !!cmd)
        ? { shell_calls: [{ command: cmd, ...shellOutput(input.tool_response) }] }
        : {}),
      ...(transcriptPath !== undefined ? { transcript_path: transcriptPath } : {}),
      ...(input.stop_hook_active === true ? { stop_hook_active: true } : {}),
      ...(capabilities ? { capabilities } : {}),
      ...(delegated ? { delegated: true } : {}),
    };
    const daemon = await sendHook(seamSocketPath(authDir), dir, HOOK_BUILD, req, TIMEOUT_MS);
    const reply = daemon?.evaluated
      ? daemon
      : evaluateLifecycleHook(req, {
          authDir,
          turnLost: (p) => {
            const t = lastTurn(p);
            return !!t && lostWord(t);
          },
        });
    const emit = (hookEventName: string, extra: Record<string, unknown>) =>
      process.stdout.write(
        `${JSON.stringify({ hookSpecificOutput: { hookEventName, ...extra } })}\n`,
      );
    if (event === "PreToolUse" && reply.decision === "deny")
      emit("PreToolUse", {
        permissionDecision: "deny",
        permissionDecisionReason: reply.reason || "Blocked by workspace policy.",
      });
    else if (event === "Stop" && reply.system_message)
      process.stdout.write(`${JSON.stringify({ systemMessage: reply.system_message })}\n`);
    else if ((event === "SessionStart" || event === "PostToolUse") && reply.messages?.length)
      emit(event, { additionalContext: reply.messages.join("\n\n") });
  } catch {}
  process.exitCode = 0;
}
