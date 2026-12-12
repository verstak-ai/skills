// Daemon-side unified lifecycle hook host (graph @nks/nks-dev, nodes #12883, #12885, #11537,
// #12751): combines session binding, usage & stop acknowledgement with lifecycle ritual/guard
// evaluation and automatic `attrs.repository` backfill on the first git push after `origin` appears.
import { standingRites } from "../cli/hookkinds.ts";
import { lastTurn } from "../cli/turnread.ts";
import { tool } from "../delivery/index.ts";
import { backfillLocalOrigin } from "../shared/binding.ts";
import { evaluateLifecycleHook } from "../shared/lifecycle-hook.ts";
import { isNarrowMediatorCaps, resolveEffectiveCaps } from "../shared/mediator-lifecycle.ts";
import { repoRoot } from "../shared/reposigns.ts";
import { pushed } from "../shared/ritualjudge.ts";
import { runIn } from "../shared/scope.ts";
import type {
  SeamAgyHookRequest,
  SeamHookRequest,
  SeamHookResponse,
  SeamLifecycleHookRequest,
} from "../shared/seam.ts";
import { resolveSessionCapabilities } from "../shared/session-caps.ts";
import { lostWord } from "../shared/turnend.ts";
import { handleAgyHook } from "./agy-hook-host.ts";
import { callTool } from "./call.ts";
import { CFG } from "./config.ts";
import { triggerDaemonMemorySync } from "./memory-sync.ts";
import { otherRealm } from "./realms.ts";
import type { BridgeSession } from "./session.ts";
import { handleSessionHook } from "./session-hook-host.ts";
import { state } from "./transport.ts";

const syncedOriginHolons = new Set<string>();

/** Sync `attrs.repository` onto `#holon` using a matching session in the same graph. */
export function syncHolonRepository(
  engines: Map<string, BridgeSession>,
  graph: string,
  holon: string,
  repository: string,
): void {
  const key = `${graph}#${holon}=${repository}`;
  if (syncedOriginHolons.has(key)) return;
  let picked: BridgeSession | null = null;
  for (const engine of engines.values()) {
    if (!engine.scope) continue;
    const matches = runIn(engine.scope, () => {
      if (CFG.satellite && !state.standing) return false;
      return !state.standing || !otherRealm(graph, state.standing.realm);
    });
    if (matches) {
      picked = engine;
      if (runIn(engine.scope, () => !!state.standing)) break;
    }
  }
  if (!picked?.scope) return;
  void runIn(picked.scope, async () => {
    const looked = await callTool(tool("look"), { realm: graph, node_id: `#${holon}` });
    if (looked.isError) return;
    if (/^\s*repository:\s*\S+/m.test(looked.text)) {
      syncedOriginHolons.add(key);
      return;
    }
    const ver = Number(/\(#\d+,\s*holon,\s*v(\d+)\)/.exec(looked.text)?.[1] ?? 0);
    if (!ver) return;
    const updated = await callTool(tool("update"), {
      realm: graph,
      node_id: `#${holon}`,
      basis_version: ver,
      attrs: { repository },
      reasoning: "Backfill repository origin on first git push",
    });
    if (!updated.isError) syncedOriginHolons.add(key);
  }).catch(() => {});
}

function maybeBackfillOrigin(
  engines: Map<string, BridgeSession>,
  authDir: string,
  req: SeamLifecycleHookRequest,
): void {
  if (!req.cwd || !req.shell_calls?.some((c) => pushed(c, req.cwd ?? null))) return;
  const root = repoRoot(req.cwd);
  if (!root) return;
  const info = backfillLocalOrigin(root, authDir);
  if (info?.holon) syncHolonRepository(engines, info.graph, info.holon, info.repository);
}

export function handleDaemonHook(
  engines: Map<string, BridgeSession>,
  attached: (id: string) => boolean,
  authDir: string,
  req: SeamHookRequest,
): SeamHookResponse {
  let base: SeamHookResponse = { bound: false };
  if (req.harness === "claude-code" && "session_id" in req && req.session_id) {
    base = handleSessionHook(engines, attached, {
      harness: "claude-code",
      event: req.event,
      session_id: req.session_id,
      ancestors: req.ancestors ?? [],
    });
  } else if (req.harness === "antigravity" && "conversation_id" in req && req.conversation_id) {
    base = handleAgyHook(engines, req as SeamAgyHookRequest);
  }

  const life = req as SeamLifecycleHookRequest;
  const dir = life.cwd || process.cwd();
  const evaluated = evaluateLifecycleHook(life, {
    authDir,
    inDaemon: true,
    skipRite:
      req.harness === "claude-code"
        ? (root, sourceOrTool, kind) => standingRites(root, sourceOrTool).has(`hook.${kind}`)
        : undefined,
    turnLost: (path) => {
      const turn = lastTurn(path);
      return !!turn && lostWord(turn);
    },
  });

  if (life.event === "PostToolUse" || life.event === "PostInvocation") {
    maybeBackfillOrigin(engines, authDir, life);
  }

  const sessionId =
    ("session_id" in req && req.session_id) ||
    ("conversation_id" in req && req.conversation_id) ||
    undefined;
  if (
    isNarrowMediatorCaps(
      resolveSessionCapabilities(
        sessionId,
        () => resolveEffectiveCaps(life.capabilities, dir, authDir),
        authDir,
      ),
    )
  ) {
    if (
      life.event === "UserPromptSubmit" ||
      (life.event === "PreInvocation" && life.transcript_path)
    ) {
      triggerDaemonMemorySync(engines, authDir, {
        cwd: dir,
        trigger: "user_word",
        ...(life.user_prompt ? { userPrompt: life.user_prompt } : {}),
        ...(life.transcript_path ? { transcriptPath: life.transcript_path } : {}),
      });
    } else if (
      (life.event === "Stop" || life.event === "SessionEnd") &&
      !life.stop_hook_active &&
      !life.continuation_active &&
      life.transcript_path
    ) {
      triggerDaemonMemorySync(engines, authDir, {
        cwd: dir,
        trigger: "session_end",
        transcriptPath: life.transcript_path,
      });
    }
  }

  const mergedMessages = [...(base.messages ?? []), ...(evaluated?.messages ?? [])];
  return {
    ...base,
    ...evaluated,
    ...(mergedMessages.length ? { messages: mergedMessages } : {}),
    evaluated: true,
  };
}
