// Daemon-delegated lifecycle hooks inside a pi session (graph @nks/nks-dev, nodes #12926, #12974):
// startup/HQ/onboarding word on the first before_agent_start, PreToolUse local memory-guard,
// narrow-mode ontological skill isolation, and native question gate on tool_call, push/merge notes
// on bash tool_result, and compaction role recovery on session_compact.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { envName, LOGGERS, PRODUCT } from "../delivery/index.ts";
import { devOracleCapabilities } from "../shared/dev-oracle.ts";
import { markFrame } from "../shared/frame-text.ts";
import { QUESTION_TOOLS } from "../shared/lifecycle-core.ts";
import { evaluateLifecycleHook } from "../shared/lifecycle-hook.ts";
import { isNarrowMediatorCaps } from "../shared/mediator-lifecycle.ts";
import type { SeamHookResponse, SeamLifecycleHookRequest } from "../shared/seam.ts";
import { seamSocketPath } from "../shared/seam-entrance.ts";
import { sendHook } from "../shared/seam-hook-client.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { VERSION } from "../shared/version.ts";

const TIMEOUT_MS = Number(process.env[envName("SESSION_HOOK_TIMEOUT_MS")]) || 250;
const HOOK_BUILD = `v${VERSION}+pi-extension`;
const WRITE_GUARD_TOOLS = new Set(["write", "edit", "patch", "apply_patch"]);
const NARROW_READ_TOOLS = new Set(["read", "bash"]);

function ctxDir(ctx: unknown, fallback: string): string {
  const c = (ctx as { cwd?: unknown } | null)?.cwd;
  return typeof c === "string" && c.trim() ? c.trim() : fallback;
}

async function runPiHook(req: SeamLifecycleHookRequest): Promise<Partial<SeamHookResponse>> {
  const authDir = authDirFromEnv();
  const dir = req.cwd || process.cwd();
  const lang = process.env[envName("BRIDGE_LANG")];
  const full: SeamLifecycleHookRequest = lang ? { ...req, lang } : req;
  // In experimental narrow mediator mode (`oracle` / `collab`), evaluate locally so an older
  // running machine daemon cannot inject the legacy full-steward startup ritual (#12974).
  if (isNarrowMediatorCaps(full.capabilities)) {
    return evaluateLifecycleHook(full, { authDir });
  }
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

  const capsFlag = `${PRODUCT}-capabilities`;
  const readCaps = (cwd = sessionDir): string | undefined => {
    const v = (pi as { getFlag?: typeof pi.getFlag }).getFlag?.(capsFlag);
    const s =
      (typeof v === "string" && v.trim()) ||
      process.env[envName("BRIDGE_CAPABILITIES")]?.trim() ||
      devOracleCapabilities(cwd, authDirFromEnv());
    return s || undefined;
  };

  const readSessionFile = (ctx: unknown): string | undefined => {
    const mgr = (ctx as { sessionManager?: { getSessionFile?: () => unknown } } | null)
      ?.sessionManager;
    const f = typeof mgr?.getSessionFile === "function" ? mgr.getSessionFile() : undefined;
    return typeof f === "string" && f.trim() ? f.trim() : undefined;
  };

  pi.on("before_agent_start", async (event, ctx) => {
    const cwd = ctxDir(ctx, sessionDir);
    const key = sessionKey(ctx, cwd);
    const capabilities = readCaps(cwd);
    const transcript = readSessionFile(ctx);
    const promptText =
      typeof (event as { prompt?: unknown } | undefined)?.prompt === "string"
        ? String((event as { prompt?: string }).prompt)
        : undefined;
    if (seenSessions.has(key)) {
      if (isNarrowMediatorCaps(capabilities) && (promptText || transcript)) {
        await runPiHook({
          harness: "pi",
          event: "UserPromptSubmit",
          cwd,
          ...(promptText ? { user_prompt: promptText } : {}),
          ...(transcript ? { transcript_path: transcript } : {}),
          ...(capabilities ? { capabilities } : {}),
        });
      }
      return;
    }
    seenSessions.add(key);
    const reply = await runPiHook({
      harness: "pi",
      event: "SessionStart",
      source: "startup",
      cwd,
      ...(capabilities ? { capabilities } : {}),
    });
    if (!reply.messages?.length) return;
    const block = reply.messages.join("\n\n");
    const base = typeof event?.systemPrompt === "string" ? event.systemPrompt : "";
    return { systemPrompt: base ? `${base}\n\n${block}` : block };
  });

  pi.on("session_shutdown", async (_event, ctx) => {
    const cwd = ctxDir(ctx, sessionDir);
    const capabilities = readCaps(cwd);
    const transcript = readSessionFile(ctx);
    if (!isNarrowMediatorCaps(capabilities) || !transcript) return;
    await runPiHook({
      harness: "pi",
      event: "SessionEnd",
      cwd,
      transcript_path: transcript,
      ...(capabilities ? { capabilities } : {}),
    });
  });

  pi.on("tool_call", async (event, ctx) => {
    const toolName = String(event?.toolName ?? "");
    const cwd = ctxDir(ctx, sessionDir);
    const capabilities = readCaps(cwd);
    const checkNarrowRead =
      isNarrowMediatorCaps(capabilities) && NARROW_READ_TOOLS.has(toolName.toLowerCase());
    if (!WRITE_GUARD_TOOLS.has(toolName) && !QUESTION_TOOLS.has(toolName) && !checkNarrowRead) {
      return;
    }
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
      ...(capabilities ? { capabilities } : {}),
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
    const capabilities = readCaps();
    const reply = await runPiHook({
      harness: "pi",
      event: "PostToolUse",
      cwd,
      tool_name: "Bash",
      shell_calls: [{ command, output, exit: 0 }],
      ...(capabilities ? { capabilities } : {}),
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
    const capabilities = readCaps();
    const reply = await runPiHook({
      harness: "pi",
      event: "SessionStart",
      source: "compact",
      cwd,
      ...(capabilities ? { capabilities } : {}),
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
