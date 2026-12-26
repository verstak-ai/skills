// Daemon-delegated lifecycle hooks inside a pi session (graph @nks/nks-dev, nodes #12926, #12974):
// startup/HQ/onboarding word on the first before_agent_start, PreToolUse local memory-guard,
// narrow-mode ontological skill isolation, and native question gate on tool_call, push/merge notes
// on bash tool_result, and compaction role recovery on session_compact.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { envName, PRODUCT, tool } from "../delivery/index.ts";
import { devOracleCapabilities, hookClientCapabilities } from "../shared/dev-oracle.ts";
import { QUESTION_TOOLS } from "../shared/lifecycle-core.ts";
import { evaluateLifecycleHook } from "../shared/lifecycle-hook.ts";
import { isNarrowMediatorCaps } from "../shared/mediator-lifecycle.ts";
import { isDelegatedHookPayload } from "../shared/memory-hook-spawn.ts";
import type { SeamHookResponse, SeamLifecycleHookRequest } from "../shared/seam.ts";
import { seamSocketPath } from "../shared/seam-entrance.ts";
import { sendHook } from "../shared/seam-hook-client.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { VERSION } from "../shared/version.ts";
import { feedMessage } from "./feed.ts";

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
  const delegated =
    Boolean(req.delegated) ||
    isDelegatedHookPayload({
      cwd: dir,
      userPrompt: req.user_prompt,
      transcriptPath: req.transcript_path,
      delegated: req.delegated,
    });
  const full: SeamLifecycleHookRequest = {
    ...req,
    ...(lang ? { lang } : {}),
    ...(delegated ? { delegated: true } : {}),
  };
  // In experimental narrow mediator mode (`oracle` / `collab`), evaluate locally so an older
  // running machine daemon cannot inject the legacy full-steward startup ritual (#12974).
  if (full.capabilities?.split(",").includes("oracle")) {
    return evaluateLifecycleHook(full, { authDir });
  }
  const daemonReply = await sendHook(seamSocketPath(authDir), dir, HOOK_BUILD, full, TIMEOUT_MS);
  return daemonReply?.evaluated ? daemonReply : evaluateLifecycleHook(full, { authDir });
}

function sessionIdOf(ctx: unknown): string | undefined {
  const mgr = (ctx as { sessionManager?: { getSessionId?: () => unknown } } | null)?.sessionManager;
  const id = typeof mgr?.getSessionId === "function" ? mgr.getSessionId() : undefined;
  return typeof id === "string" && id.trim() ? id.trim() : undefined;
}

function liveCapsFromListed(
  names: readonly string[] | null | undefined,
): string | null | undefined {
  if (!names?.length) return undefined;
  const set = new Set(names);
  const hasRawGraph = set.has(tool("look")) || set.has(tool("orient"));
  const hasRawCase = set.has(tool("case"));
  const hasOracle = set.has(tool("oracle"));
  const hasCollab = set.has(tool("collab"));
  if (hasRawGraph && hasRawCase)
    return hasOracle ? (hasCollab ? "graph,case,oracle,collab" : "graph,case,oracle") : null;
  if (hasRawGraph && hasCollab && !hasRawCase) return "graph,collab";
  if (hasOracle && hasCollab && !hasRawGraph && !hasRawCase) return "oracle,collab";
  if (hasOracle && !hasRawGraph) return "oracle";
  if (hasCollab && !hasRawCase) return "collab";
  return undefined;
}

export function setupLifecycle(
  pi: ExtensionAPI,
  getListed: () => readonly string[] | null = () => null,
): void {
  const seenSessions = new Set<string>();
  const sessionDir = process.cwd();

  const capsFlag = `${PRODUCT}-capabilities`;
  const readCaps = (cwd = sessionDir): string | undefined => {
    const live = liveCapsFromListed(getListed());
    if (live !== undefined) return live ?? undefined;
    const v = (pi as { getFlag?: typeof pi.getFlag }).getFlag?.(capsFlag);
    const authDir = authDirFromEnv();
    const s =
      (typeof v === "string" && v.trim()) ||
      hookClientCapabilities(cwd, authDir) ||
      devOracleCapabilities(cwd, authDir);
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
    const sid = sessionIdOf(ctx);
    const key = sid ?? cwd;
    const capabilities = readCaps(cwd);
    const transcript = readSessionFile(ctx);
    const promptText =
      typeof (event as { prompt?: unknown } | undefined)?.prompt === "string"
        ? String((event as { prompt?: string }).prompt)
        : undefined;
    const fireUserPrompt = async (): Promise<void> => {
      if (!isNarrowMediatorCaps(capabilities) || (!promptText && !transcript)) return;
      await runPiHook({
        harness: "pi",
        event: "UserPromptSubmit",
        cwd,
        ...(sid ? { session_id: sid } : {}),
        ...(promptText ? { user_prompt: promptText } : {}),
        ...(transcript ? { transcript_path: transcript } : {}),
        ...(capabilities ? { capabilities } : {}),
      });
    };
    if (seenSessions.has(key)) {
      await fireUserPrompt();
      return;
    }
    seenSessions.add(key);
    const reply = await runPiHook({
      harness: "pi",
      event: "SessionStart",
      source: "startup",
      cwd,
      ...(sid ? { session_id: sid } : {}),
      ...(capabilities ? { capabilities } : {}),
    });
    await fireUserPrompt();
    if (!reply.messages?.length) return;
    const block = reply.messages.join("\n\n");
    const base = typeof event?.systemPrompt === "string" ? event.systemPrompt : "";
    return { systemPrompt: base ? `${base}\n\n${block}` : block };
  });

  pi.on("agent_end", async (event, ctx) => {
    const ev = event as
      | { willRetry?: unknown; messages?: readonly { role?: string; stopReason?: string }[] }
      | undefined;
    if (ev?.willRetry) return;
    const last = [...(ev?.messages ?? [])].reverse().find((m) => m?.role === "assistant");
    if (last?.stopReason === "aborted" || last?.stopReason === "error") return;
    const cwd = ctxDir(ctx, sessionDir);
    const capabilities = readCaps(cwd);
    const transcript = readSessionFile(ctx);
    const sid = sessionIdOf(ctx);
    if (!isNarrowMediatorCaps(capabilities) || !transcript) return;
    await runPiHook({
      harness: "pi",
      event: "Stop",
      cwd,
      transcript_path: transcript,
      leaf: ctx.sessionManager?.getLeafId?.() ?? undefined,
      ...(sid ? { session_id: sid } : {}),
      ...(capabilities ? { capabilities } : {}),
    });
  });

  pi.on("session_shutdown", async (_event, ctx) => {
    const cwd = ctxDir(ctx, sessionDir);
    const capabilities = readCaps(cwd);
    const transcript = readSessionFile(ctx);
    const sid = sessionIdOf(ctx);
    if (!isNarrowMediatorCaps(capabilities) || !transcript) return;
    await runPiHook({
      harness: "pi",
      event: "SessionEnd",
      cwd,
      transcript_path: transcript,
      leaf: ctx.sessionManager?.getLeafId?.() ?? undefined,
      ...(sid ? { session_id: sid } : {}),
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
    const capabilities = readCaps(cwd);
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
    const capabilities = readCaps(cwd);
    const reply = await runPiHook({
      harness: "pi",
      event: "SessionStart",
      source: "compact",
      cwd,
      ...(capabilities ? { capabilities } : {}),
    });
    if (!reply.messages?.length) return;
    pi.sendMessage(feedMessage(reply.messages.join("\n\n"), [], { compacted: true }), {
      triggerTurn: false,
      deliverAs: "nextTurn",
    });
  });
}
