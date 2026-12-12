// Unified lifecycle hook evaluation across Claude Code, OpenCode and Antigravity
// (graph @nks/nks-dev, nodes #12882, #12883, #11719). Layers compaction recovery, local memory
// write guard and lost-turn Stop handling on top of `evaluateLifecycleCore`.
import { COMPACTION, COVER, LANGS, REPO_SIGNS, RITUAL_START, TURN } from "../delivery/index.ts";
import { backfillLocalOrigin } from "./binding.ts";
import { repoContractWarning } from "./covercontract.ts";
import { type Lang, wordsIn } from "./lang.ts";
import { evaluateLifecycleCore, type LifecycleCoreDeps } from "./lifecycle-core.ts";
import {
  evaluateMediatorLifecycle,
  isNarrowMediatorCaps,
  resolveEffectiveCaps,
} from "./mediator-lifecycle.ts";
import { spawnDetachedMemorySync } from "./memory-hook-spawn.ts";
import { inLocalMemory } from "./memorypath.ts";
import { type HookHarness, repoRoot, repoSigns } from "./reposigns.ts";
import { ritualCover } from "./ritualcover.ts";
import type { SeamHookResponse, SeamLifecycleHookRequest } from "./seam.ts";
import { seatByDir } from "./seatbydir.ts";
import { resolveSessionCapabilities } from "./session-caps.ts";
import { authDirFromEnv } from "./standings.ts";
import { TURN_RITE } from "./turnend.ts";

const WRITE_TOOLS = new Set([
  "Write",
  "Edit",
  "MultiEdit",
  "NotebookEdit",
  "write_file",
  "edit_file",
  "write_to_file",
  "replace_file_content",
  "multi_replace_file_content",
  "edit_notebook",
  "write",
  "edit",
  "patch",
  "apply_patch",
]);

function writePathsOf(toolName: string, input: Record<string, unknown> | undefined): string[] {
  const i = input ?? {};
  if (toolName === "patch" || toolName === "apply_patch") {
    return [
      ...String(i.patchText ?? "").matchAll(
        /^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm,
      ),
    ].map((m) => (m[1] ?? "").trim());
  }
  if (!WRITE_TOOLS.has(toolName)) return [];
  const candidates = [i.file_path, i.notebook_path, i.Path, i.TargetFile, i.path, i.filePath];
  return candidates.filter((v): v is string => typeof v === "string" && v.length > 0);
}

export interface LifecycleEvalDeps extends LifecycleCoreDeps {
  turnLost?: (transcriptPath: string) => boolean;
  /** True inside the live daemon, which dispatches background memory sync itself (#12994). */
  inDaemon?: boolean;
}

export function evaluateLifecycleHook(
  req: SeamLifecycleHookRequest,
  deps: LifecycleEvalDeps = {},
): Partial<SeamHookResponse> {
  const dir = req.cwd || process.cwd();
  const harness = req.harness as HookHarness;
  const authDir = deps.authDir ?? authDirFromEnv();
  const reqLang: Lang | undefined = (LANGS as readonly string[]).includes(req.lang ?? "")
    ? (req.lang as Lang)
    : undefined;

  const mediator = evaluateMediatorLifecycle(req, { ...deps, authDir }, reqLang);
  const core =
    mediator ??
    evaluateLifecycleCore(req, {
      ...deps,
      authDir,
      onPush:
        deps.onPush ??
        ((d) => {
          const top = repoRoot(d);
          if (top) backfillLocalOrigin(top, authDir);
        }),
    });
  if (core !== null) {
    if (req.event === "SessionStart" && (req.source || "startup") !== "compact") {
      const cover = ritualCover(dir, COVER, authDir);
      const warning = repoContractWarning(dir, cover?.lang ?? reqLang);
      if (warning) return { ...core, messages: [warning, ...(core.messages ?? [])] };
    }
    return core;
  }

  if (req.event === "PreToolUse") {
    const paths = writePathsOf(String(req.tool_name ?? ""), req.tool_input);
    if (paths.length) {
      const cover = ritualCover(dir, COVER, authDir);
      if (cover?.on.has("guard") && paths.some((p) => inLocalMemory(p, dir))) {
        return {
          decision: "deny",
          reason: wordsIn(RITUAL_START, cover.lang ?? reqLang).guard(
            cover.graph,
            cover.sections.persist ?? null,
          ),
        };
      }
    }
    return { decision: "allow" };
  }

  if (req.event === "SessionStart" && (req.source || "startup") === "compact") {
    const W = wordsIn(COMPACTION, reqLang);
    const seat = seatByDir(authDir, dir, req.harness);
    if (seat) {
      return {
        messages: [
          W.back(seat.karta, seat.name, seat.realm) + W.restand(seat.karta, seat.name, seat.realm),
        ],
      };
    }
    const { verdict } = repoSigns(dir, harness, REPO_SIGNS, COVER, authDir);
    return verdict === "aligned" || verdict === "partial" ? { messages: [W.bare()] } : {};
  }

  if (
    !deps.inDaemon &&
    isNarrowMediatorCaps(
      resolveSessionCapabilities(
        req.session_id?.trim() || req.conversation_id?.trim() || undefined,
        () => resolveEffectiveCaps(req.capabilities, dir, authDir),
        authDir,
      ),
    )
  ) {
    if (
      req.event === "UserPromptSubmit" ||
      (req.event === "PreInvocation" && req.transcript_path)
    ) {
      spawnDetachedMemorySync({
        cwd: dir,
        authDir,
        trigger: "user_word",
        ...(req.user_prompt ? { userPrompt: req.user_prompt } : {}),
        ...(req.transcript_path ? { transcriptPath: req.transcript_path } : {}),
      });
    } else if (
      (req.event === "Stop" || req.event === "SessionEnd") &&
      !req.stop_hook_active &&
      !req.continuation_active &&
      req.transcript_path
    ) {
      spawnDetachedMemorySync({
        cwd: dir,
        authDir,
        trigger: "session_end",
        transcriptPath: req.transcript_path,
      });
    }
  }

  if (req.event === "Stop") {
    if (req.stop_hook_active || req.continuation_active || !req.transcript_path) return {};
    const cover = ritualCover(dir, COVER, authDir);
    if (cover && !cover.on.has(TURN_RITE)) return {};
    if (deps.turnLost?.(req.transcript_path)) {
      return { system_message: wordsIn(TURN, cover?.lang ?? reqLang).wake() };
    }
    return {};
  }

  return {};
}
