// Antigravity (agy) lifecycle hook — standalone small bundle (graph @nks/nks-dev, nodes #11537,
// #12882, #12883). Registered in agy-plugin/hooks.json for SessionStart, PreToolUse (ask_question),
// PreInvocation, PostInvocation and Stop. Delegates over the local seam socket to the machine
// daemon, with local offline evaluation when the daemon is cold or idle.
import { homedir } from "node:os";
import { join } from "node:path";

import { COVER } from "../delivery/patterns/cover.ts";
import { envName, HOME_DIR } from "../delivery/product.ts";
import { AGY_COMPACT_BARE } from "../delivery/words/compaction.ts";
import {
  advanceTranscript,
  agyCursorDir,
  agyCursorPath,
  readAgyCursor,
  writeAgyCursor,
} from "../shared/agy-cursor.ts";
import {
  type AgyTranscriptState,
  type CompletedShellCall,
  usageParamsOf,
} from "../shared/agy-transcript.ts";
import { readServerFlowMode } from "../shared/flow-mode.ts";
import { envHookCapabilities } from "../shared/hook-client-caps.ts";
import { wordsIn } from "../shared/lang.ts";
import { evaluateLifecycleCore } from "../shared/lifecycle-core.ts";
import { readRitualCover } from "../shared/ritualcover-read.ts";
import type { SeamHookRequest, SeamLifecycleHookRequest } from "../shared/seam.ts";
import { sendHook } from "../shared/seam-hook-client.ts";
import { seamSocketPath } from "../shared/seam-path.ts";
import { VERSION } from "../shared/version.ts";

type AgyEvent = "SessionStart" | "PreToolUse" | "PreInvocation" | "PostInvocation" | "Stop";

const SOCKET_TIMEOUT_MS = Number(process.env[envName("AGY_HOOK_TIMEOUT_MS")]) || 300;
const HOOK_BUILD = `v${VERSION}+agy-hook`;
const ORCHESTRA_WORKTREE_RE = /(?:^|[/\\])\.worktrees[/\\]orchestra-[^/\\]+(?:[/\\]|$)/i;
const SUBAGENT_TRANSCRIPT_RE = /(?:^|[/\\])(?:subagents[/\\]|agent-[^/\\]+$)/i;

interface HookInput {
  conversationId?: string;
  cwd?: string;
  workspacePaths?: string[];
  hookEventName?: string;
  modelName?: string;
  terminationReason?: string;
  transcriptPath?: string;
  toolCall?: { id?: string; name?: string; args?: Record<string, unknown> };
}

const passThrough = (event: AgyEvent): Record<string, unknown> =>
  event === "Stop"
    ? { decision: "stop" }
    : event === "PreToolUse"
      ? { decision: "allow" }
      : event === "SessionStart"
        ? { injectSteps: [] }
        : { injectSteps: [], terminationBehavior: "" };

const resolveEvent = (arg: string | undefined, input: HookInput): AgyEvent => {
  const raw = arg || input.hookEventName || "";
  return raw === "SessionStart" ||
    raw === "PreToolUse" ||
    raw === "PreInvocation" ||
    raw === "PostInvocation" ||
    raw === "Stop"
    ? raw
    : "PostInvocation";
};

function resolveHookCwd(input: HookInput): string {
  if (typeof input.cwd === "string" && input.cwd.trim()) return input.cwd.trim();
  const clean = (input.workspacePaths ?? []).filter(
    (p): p is string => typeof p === "string" && !!p.trim(),
  );
  const primary = clean.find((p) => !p.includes("/.bb/thread-storage/")) ?? clean[0];
  return primary ? primary.trim() : process.cwd();
}

async function readStdin(): Promise<HookInput> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(String(c)));
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  try {
    return raw ? (JSON.parse(raw) as HookInput) : {};
  } catch {
    return {};
  }
}

async function main(): Promise<void> {
  const input = await readStdin();
  const event = resolveEvent(process.argv[2], input);
  const fallback = passThrough(event);
  const out = (v: unknown) => process.stdout.write(JSON.stringify(v));
  try {
    const conv = typeof input.conversationId === "string" ? input.conversationId.trim() : "";
    const authDir = process.env[envName("BRIDGE_AUTH_DIR")] || join(homedir(), HOME_DIR);
    const cwd = resolveHookCwd(input);
    const hasExplicitTarget = Boolean(
      (typeof input.cwd === "string" && input.cwd.trim()) ||
      (Array.isArray(input.workspacePaths) && input.workspacePaths.length > 0),
    );
    if (!conv && event !== "PreToolUse" && event !== "SessionStart") return void out(fallback);

    let standingRefs: { id: string; gen: string }[] | undefined;
    let usage: Record<string, unknown> | undefined;
    let justCompacted = false;
    let cursorFile = "";
    let nextState: AgyTranscriptState | null = null;
    const completedCmds: CompletedShellCall[] = [];
    if (conv) {
      cursorFile = agyCursorPath(authDir, conv);
      const prev = readAgyCursor(cursorFile);
      standingRefs = prev?.standing_refs?.length ? prev.standing_refs : undefined;
      if (
        (event === "PreInvocation" || event === "PostInvocation" || event === "Stop") &&
        input.transcriptPath
      ) {
        const next = advanceTranscript(
          input.transcriptPath,
          prev,
          event === "PostInvocation" ? completedCmds : undefined,
        );
        nextState = next;
        standingRefs = next.standing_refs.length ? next.standing_refs : undefined;
        if (event === "PreInvocation") {
          justCompacted = Boolean(
            next.compacted_pending &&
            next.checkpoints &&
            next.notified_checkpoint !== next.checkpoints,
          );
          if (!justCompacted && (!prev || next.offset !== prev.offset)) {
            writeAgyCursor(cursorFile, agyCursorDir(authDir), next);
          }
        } else {
          if (
            !prev ||
            next.offset !== prev.offset ||
            (prev.queued_cmds?.length ?? 0) !== (next.queued_cmds?.length ?? 0)
          ) {
            writeAgyCursor(cursorFile, agyCursorDir(authDir), next);
          }
          usage = usageParamsOf(next, input.modelName) ?? undefined;
        }
      }
    }

    const lang = process.env[envName("BRIDGE_LANG")];
    const capabilities = envHookCapabilities(cwd, authDir);
    const delegated = Boolean(
      process.env[envName("SPAWNED_FOR")]?.trim() ||
      ORCHESTRA_WORKTREE_RE.test(cwd) ||
      (input.transcriptPath && SUBAGENT_TRANSCRIPT_RE.test(input.transcriptPath)),
    );
    const req: SeamHookRequest = {
      harness: "antigravity",
      event,
      conversation_id: conv,
      cwd,
      stages: true,
      ...(lang ? { lang } : {}),
      ...(typeof input.toolCall?.name === "string" ? { tool_name: input.toolCall.name } : {}),
      ...(input.toolCall?.args && typeof input.toolCall.args === "object"
        ? { tool_input: input.toolCall.args }
        : {}),
      ...(completedCmds.length ? { shell_calls: completedCmds } : {}),
      ...(standingRefs ? { standing_refs: standingRefs } : {}),
      ...(usage ? { usage } : {}),
      ...(justCompacted ? { context_restored: true } : {}),
      ...(event === "Stop" && input.terminationReason
        ? { termination_reason: input.terminationReason }
        : {}),
      ...(capabilities ? { capabilities } : {}),
      ...(delegated ? { delegated: true } : {}),
    };

    const daemonReply = await sendHook(
      seamSocketPath(authDir),
      cwd,
      HOOK_BUILD,
      req,
      SOCKET_TIMEOUT_MS,
    );
    const canEvalOffline =
      hasExplicitTarget &&
      (event === "SessionStart" ||
        event === "PreToolUse" ||
        (event === "PostInvocation" && completedCmds.length > 0));
    const reply = daemonReply?.evaluated
      ? daemonReply
      : canEvalOffline
        ? {
            ...daemonReply,
            ...(evaluateLifecycleCore(req as SeamLifecycleHookRequest, { authDir }) ?? {}),
          }
        : daemonReply;

    if (event === "PreToolUse") {
      return void out(
        reply?.decision === "deny"
          ? { decision: "deny", ...(reply.reason ? { reason: reply.reason } : {}) }
          : { decision: "allow" },
      );
    }
    const sysSteps = (msgs?: string[]) =>
      (msgs ?? []).map((m) => ({ systemMessage: { systemMessage: m } }));
    if (event === "SessionStart") return void out({ injectSteps: sysSteps(reply?.messages) });
    if (event === "PreInvocation" && reply?.stop?.text) {
      return void out({
        injectSteps: [{ errorMessage: { userMessage: reply.stop.text } }],
        terminationBehavior: "terminate",
      });
    }
    if (event === "PreInvocation" && justCompacted && nextState) {
      nextState.notified_checkpoint = nextState.checkpoints;
      writeAgyCursor(cursorFile, agyCursorDir(authDir), nextState);
      const cover = hasExplicitTarget ? readRitualCover(cwd, COVER, authDir) : null;
      let msgs = reply?.messages ?? [];
      if (!msgs.length && cover) {
        const rawCaps =
          capabilities ?? (readServerFlowMode(authDir) === "mediated" ? "oracle,collab" : "");
        const capSet =
          rawCaps && rawCaps !== "raw"
            ? new Set(
                rawCaps
                  .split(",")
                  .map((s) => s.trim().toLowerCase())
                  .filter(Boolean),
              )
            : null;
        const narrow = Boolean(capSet?.has("oracle") && !capSet.has("graph"));
        const hasSec = Boolean(capSet?.has("collab") || capSet?.has("secretary"));
        const w = wordsIn(AGY_COMPACT_BARE, cover.lang);
        msgs = [narrow ? w.bareNarrow(hasSec) : w.bare()];
      }
      if (msgs.length) return void out({ injectSteps: sysSteps(msgs), terminationBehavior: "" });
      return void out(fallback);
    }
    if (event === "PostInvocation" && reply?.messages?.length) {
      return void out({ injectSteps: sysSteps(reply.messages), terminationBehavior: "" });
    }
    out(fallback);
  } catch {
    out(fallback);
  }
}

void main();
