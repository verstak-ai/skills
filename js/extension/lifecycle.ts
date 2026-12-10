// Daemon-delegated lifecycle hooks inside a pi session (graph @nks/nks-dev, node #12926):
// startup/HQ/onboarding word on the first before_agent_start, PreToolUse local memory-guard and
// native question gate on tool_call, push/merge notes + origin backfill on bash tool_result,
// and compaction role recovery on session_compact.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { envName, LOGGERS } from "../delivery/index.ts";
import { markFrame } from "../shared/frame-text.ts";
import { QUESTION_TOOLS } from "../shared/lifecycle-core.ts";
import { evaluateLifecycleHook } from "../shared/lifecycle-hook.ts";
import type { SeamHookResponse, SeamLifecycleHookRequest } from "../shared/seam.ts";
import { seamSocketPath } from "../shared/seam-entrance.ts";
import { sendHook } from "../shared/seam-hook-client.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { VERSION } from "../shared/version.ts";

const TIMEOUT_MS = Number(process.env[envName("SESSION_HOOK_TIMEOUT_MS")]) || 250;
const HOOK_BUILD = `v${VERSION}+pi-extension`;
const WRITE_GUARD_TOOLS = new Set(["write", "edit", "patch", "apply_patch"]);

function ctxDir(ctx: unknown, fallback: string): string {
  const c = (ctx as { cwd?: unknown } | null)?.cwd;
  return typeof c === "string" && c.trim() ? c.trim() : fallback;
}

async function runPiHook(req: SeamLifecycleHookRequest): Promise<Partial<SeamHookResponse>> {
  const authDir = authDirFromEnv();
  const dir = req.cwd || process.cwd();
  const lang = process.env[envName("BRIDGE_LANG")];
  const full: SeamLifecycleHookRequest = lang ? { ...req, lang } : req;
  const daemonReply = await sendHook(seamSocketPath(authDir), dir, HOOK_BUILD, full, TIMEOUT_MS);
  return daemonReply?.evaluated ? daemonReply : evaluateLifecycleHook(full, { authDir });
}

function sessionKey(ctx: unknown, cwd: string): string {
  const mgr = (ctx as { sessionManager?: { getSessionId?: () => unknown } } | null)?.sessionManager;
  const id = typeof mgr?.getSessionId === "function" ? mgr.getSessionId() : undefined;
  return typeof id === "string" && id ? id : cwd;
}

export function setupLifecycle(pi: ExtensionAPI): void {
  const seenSessions = new Set<string>();
  const sessionDir = process.cwd();

  pi.on("before_agent_start", async (event, ctx) => {
    const cwd = ctxDir(ctx, sessionDir);
    const key = sessionKey(ctx, cwd);
    if (seenSessions.has(key)) return;
    seenSessions.add(key);
    const reply = await runPiHook({
      harness: "pi",
      event: "SessionStart",
      source: "startup",
      cwd,
    });
    if (!reply.messages?.length) return;
    const block = reply.messages.join("\n\n");
    const base = typeof event?.systemPrompt === "string" ? event.systemPrompt : "";
    return { systemPrompt: base ? `${base}\n\n${block}` : block };
  });

  pi.on("tool_call", async (event, ctx) => {
    const toolName = String(event?.toolName ?? "");
    if (!WRITE_GUARD_TOOLS.has(toolName) && !QUESTION_TOOLS.has(toolName)) return;
    const cwd = ctxDir(ctx, sessionDir);
    const input =
      event?.input && typeof event.input === "object"
        ? (event.input as unknown as Record<string, unknown>)
        : {};
    const reply = await runPiHook({
      harness: "pi",
      event: "PreToolUse",
      cwd,
      tool_name: toolName,
      tool_input: input,
    });
    if (reply.decision === "deny") {
      return { block: true, reason: reply.reason || "Blocked by workspace policy." };
    }
  });

  pi.on("tool_result", async (event, ctx) => {
    if (event?.toolName !== "bash" || event.isError) return;
    const command = String((event.input as { command?: unknown } | undefined)?.command ?? "");
    if (!command) return;
    const output = (event.content ?? [])
      .map((c) => ("text" in c && typeof c.text === "string" ? c.text : ""))
      .join("\n");
    const cwd = ctxDir(ctx, sessionDir);
    const reply = await runPiHook({
      harness: "pi",
      event: "PostToolUse",
      cwd,
      tool_name: "Bash",
      shell_calls: [{ command, output, exit: 0 }],
    });
    if (!reply.messages?.length) return;
    return {
      content: [
        ...(event.content ?? []),
        { type: "text" as const, text: `\n\n${reply.messages.join("\n\n")}` },
      ],
    };
  });

  pi.on("session_compact", async (_event, ctx) => {
    const cwd = ctxDir(ctx, sessionDir);
    const reply = await runPiHook({
      harness: "pi",
      event: "SessionStart",
      source: "compact",
      cwd,
    });
    if (!reply.messages?.length) return;
    pi.sendMessage(
      {
        customType: LOGGERS.channel,
        content: markFrame(reply.messages.join("\n\n")),
        display: true,
        details: { compacted: true },
      },
      { triggerTurn: false, deliverAs: "nextTurn" },
    );
  });
}
