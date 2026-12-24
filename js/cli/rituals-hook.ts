// Thin Claude Code lifecycle hook (hooks/hooks.json; graph @nks/nks-dev, nodes #12882, #12883,
// #11719): delegates PreToolUse (AskUserQuestion & memory-guard), SessionStart, PostToolUse (Bash),
// and Stop over the local seam to the machine daemon, falling back to shared evaluation when offline.
import { readFileSync } from "node:fs";

import { envName } from "../delivery/index.ts";
import { hookClientCapabilities } from "../shared/dev-oracle.ts";
import { evaluateLifecycleHook } from "../shared/lifecycle-hook.ts";
import { isDelegatedHookPayload } from "../shared/memory-hook-spawn.ts";
import type { SeamLifecycleHookRequest } from "../shared/seam.ts";
import { seamSocketPath } from "../shared/seam-entrance.ts";
import { sendHook } from "../shared/seam-hook-client.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { lostWord } from "../shared/turnend.ts";
import { VERSION } from "../shared/version.ts";
import { standingRites } from "./hookkinds.ts";
import { ancestors } from "./sessionname.ts";
import { lastTurn } from "./turnread.ts";

const TIMEOUT_MS = Number(process.env[envName("SESSION_HOOK_TIMEOUT_MS")]) || 300;
const HOOK_BUILD = `v${VERSION}+rituals-hook`;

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
  // origin.kind ("task-notification" / "human") observed in Claude Code 2.1.273–2.1.277
  // transcripts (rituals-turn.test.mjs; graph @nks/nks-dev, #9342, #12132, #12604); remaining
  // fields below are defensive non-human stdin guards.
  origin?: { kind?: unknown };
  role?: unknown;
  isMeta?: unknown;
  agent_id?: unknown;
  isSidechain?: unknown;
  isCompactSummary?: unknown;
  isSynthetic?: unknown;
}

function hookInput(): HookInput {
  try {
    if (!process.stdin.isTTY) return (JSON.parse(readFileSync(0, "utf8")) as HookInput) ?? {};
  } catch {}
  return {};
}

function printed(r: unknown): { output: string; exit: number | null } {
  if (!r || typeof r !== "object") return { output: String(r ?? ""), exit: null };
  const o = r as { stdout?: unknown; stderr?: unknown; exit_code?: unknown };
  return {
    output: `${String(o.stdout ?? "")}\n${String(o.stderr ?? "")}`,
    exit: typeof o.exit_code === "number" ? o.exit_code : null,
  };
}

function inferEvent(input: HookInput): SeamLifecycleHookRequest["event"] {
  const raw = typeof input.hook_event_name === "string" ? input.hook_event_name : "";
  if (
    raw === "PreToolUse" ||
    raw === "SessionStart" ||
    raw === "UserPromptSubmit" ||
    raw === "PostToolUse" ||
    raw === "Stop" ||
    raw === "SessionEnd"
  )
    return raw;
  const tool = String(input.tool_name ?? "");
  return tool === "AskUserQuestion" ||
    /^(?:Write|Edit|MultiEdit|NotebookEdit|Skill|Read|Bash|Grep|Glob)$/.test(tool)
    ? "PreToolUse"
    : "SessionStart";
}

async function main(): Promise<void> {
  try {
    const input = hookInput();
    const dir =
      typeof input.cwd === "string" && input.cwd
        ? input.cwd
        : process.env.CLAUDE_PROJECT_DIR || process.cwd();
    const event = inferEvent(input);
    const source = typeof input.source === "string" ? input.source : "startup";
    if (event === "SessionStart" && source === "compact") return void (process.exitCode = 0);

    const authDir = authDirFromEnv();
    const sessionId = typeof input.session_id === "string" ? input.session_id.trim() : "";
    const shellCalls =
      event === "PostToolUse" && input.tool_name === "Bash"
        ? [{ command: String(input.tool_input?.command ?? ""), ...printed(input.tool_response) }]
        : undefined;

    const lang = process.env[envName("BRIDGE_LANG")];
    const userPrompt = typeof input.prompt === "string" ? input.prompt : undefined;
    const transcriptPath =
      typeof input.transcript_path === "string" ? input.transcript_path : undefined;
    const delegated = isDelegatedHookPayload({
      cwd: dir,
      userPrompt,
      transcriptPath,
    });
    const capabilities = hookClientCapabilities(dir, authDir);
    const req: SeamLifecycleHookRequest = {
      harness: "claude-code",
      event,
      cwd: dir,
      source,
      ...(lang ? { lang } : {}),
      ...(userPrompt !== undefined ? { user_prompt: userPrompt } : {}),
      ...(typeof input.tool_name === "string" ? { tool_name: input.tool_name } : {}),
      ...(input.tool_input && typeof input.tool_input === "object"
        ? { tool_input: input.tool_input }
        : {}),
      ...(shellCalls ? { shell_calls: shellCalls } : {}),
      ...(transcriptPath !== undefined ? { transcript_path: transcriptPath } : {}),
      ...(input.stop_hook_active === true ? { stop_hook_active: true } : {}),
      ...(sessionId ? { session_id: sessionId, ancestors: ancestors() } : {}),
      // A subagent's own call carries agent_id: its rules are not the root session's.
      ...(input.agent_id ? {} : { stages: true }),
      ...(capabilities ? { capabilities } : {}),
      ...(delegated ? { delegated: true } : {}),
      ...(input.isMeta === true ||
      input.isSidechain === true ||
      input.isCompactSummary === true ||
      input.isSynthetic === true ||
      (typeof input.role === "string" && input.role !== "user") ||
      (typeof input.origin?.kind === "string" && input.origin.kind !== "human") ||
      (event === "UserPromptSubmit" &&
        typeof input.source === "string" &&
        !["human", "user", "interactive"].includes(input.source))
        ? { non_user: true }
        : {}),
    };

    const daemonReply = await sendHook(seamSocketPath(authDir), dir, HOOK_BUILD, req, TIMEOUT_MS);
    const reply = daemonReply?.evaluated
      ? daemonReply
      : evaluateLifecycleHook(req, {
          authDir,
          skipRite: (root, s, kind) => standingRites(root, s).has(`hook.${kind}`),
          turnLost: (path) => {
            const turn = lastTurn(path);
            return !!turn && lostWord(turn);
          },
        });

    const emitSpecific = (hookEventName: string, extra: Record<string, unknown>) =>
      process.stdout.write(
        `${JSON.stringify({ hookSpecificOutput: { hookEventName, ...extra } })}\n`,
      );

    if (event === "PreToolUse") {
      if (reply.decision === "deny") {
        emitSpecific("PreToolUse", {
          permissionDecision: "deny",
          permissionDecisionReason: reply.reason || "Blocked by workspace policy.",
        });
      }
    } else if (event === "Stop" && reply.system_message) {
      process.stderr.write(`${reply.system_message}\n`);
      process.stdout.write(`${JSON.stringify({ systemMessage: reply.system_message })}\n`);
    } else if (event === "SessionStart" && !req.tool_name) {
      const msgs = (reply.messages ?? []).filter(
        (m) => !/\bonboarding\b/i.test(m) || /\[.+\]/.test(m),
      );
      if (msgs.length) emitSpecific("SessionStart", { additionalContext: msgs.join("\n\n") });
    } else if (event === "PostToolUse" && reply.messages?.length) {
      emitSpecific("PostToolUse", { additionalContext: reply.messages.join("\n\n") });
    }
  } catch {
    /* a hook never crashes the harness */
  }
  process.exitCode = 0;
}

void main();
