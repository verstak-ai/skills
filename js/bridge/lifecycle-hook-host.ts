// Daemon-side unified lifecycle hook host (graph @nks/nks-dev, nodes #12883, #12885, #11537,
// #12751): combines session binding, usage & stop acknowledgement with lifecycle ritual/guard
// evaluation and automatic `attrs.repository` backfill on the first git push after `origin` appears.
import { standingRites } from "../cli/hookkinds.ts";
import { lastTurn } from "../cli/turnread.ts";
import { COVER, LANGS, ORACLE_WORDS, tool } from "../delivery/index.ts";
import { backfillLocalOrigin } from "../shared/binding.ts";
import { isCodexClient } from "../shared/clients.ts";
import { repoAgentsBudgetWarning } from "../shared/covercontract.ts";
import { forcedLang, type Lang, wordsIn } from "../shared/lang.ts";
import { evaluateLifecycleHook } from "../shared/lifecycle-hook.ts";
import {
  isNarrowMediatorCaps,
  parseCapSet,
  resolveEffectiveCaps,
} from "../shared/mediator-lifecycle.ts";
import { isDelegatedHookPayload } from "../shared/memory-hook-spawn.ts";
import { repoRoot } from "../shared/reposigns.ts";
import { ritualCover } from "../shared/ritualcover.ts";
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
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";
import { dshPerson } from "./dsh-person-host.ts";
import { sessionOfBridge } from "./holdrecord.ts";
import { triggerDaemonMemorySync } from "./memory-sync.ts";
import { oracleEnginePath, recordDevTurnEnd } from "./oracle-engine.ts";
import { bindSource } from "./oracle-source.ts";
import { otherRealm } from "./realms.ts";
import type { BridgeSession } from "./session.ts";
import { handleSessionHook, isClaudeHumanPrompt } from "./session-hook-host.ts";
import { stageHook } from "./stagehook.ts";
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
  if (
    req.harness === "dsh" &&
    (req.event === "PersonSaid" ||
      (req.event === "UserPromptSubmit" &&
        "observed_at" in req &&
        !!req.observed_at &&
        !("user_prompt" in req && req.user_prompt)))
  ) {
    const life = req as SeamLifecycleHookRequest;
    const outcome = life.session_id
      ? dshPerson(engines, attached, life.session_id, life.observed_at)
      : "retry";
    return {
      bound: outcome === "taken",
      ...(outcome === "refused" ? { person_refused: true } : {}),
      evaluated: true,
    };
  }
  let base: SeamHookResponse = { bound: false };
  if (req.harness === "claude-code" && "session_id" in req && req.session_id) {
    base = handleSessionHook(engines, attached, {
      harness: "claude-code",
      event: req.event,
      session_id: req.session_id,
      ancestors: req.ancestors ?? [],
      ...("user_prompt" in req && typeof req.user_prompt === "string"
        ? { user_prompt: req.user_prompt, non_user: req.non_user, delegated: req.delegated }
        : {}),
    });
  } else if (req.harness === "antigravity" && "conversation_id" in req && req.conversation_id) {
    base = handleAgyHook(engines, req as SeamAgyHookRequest);
  }

  const life = req as SeamLifecycleHookRequest;
  const dir = life.cwd || process.cwd();
  if (life.session_id && (life.harness === "claude-code" || life.harness === "codex")) {
    const id = life.session_id;
    for (const [key, engine] of engines) {
      if (!engine.scope || !attached(key)) continue;
      runIn(engine.scope, () => {
        if (sessionOfBridge() !== id) return;
        if (life.harness === "claude-code" && harnessName() === "claude-code")
          bindSource("claude", id, life.transcript_path);
        if (life.harness === "codex" && isCodexClient(harnessName()))
          bindSource("codex", id, life.transcript_path);
      });
    }
  }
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
    ("session_id" in req && req.session_id?.trim()) ||
    ("conversation_id" in req && req.conversation_id?.trim()) ||
    undefined;
  const effectiveCaps =
    life.capabilities !== undefined
      ? resolveEffectiveCaps(life.capabilities, dir, authDir)
      : resolveSessionCapabilities(
          sessionId,
          () => resolveEffectiveCaps(life.capabilities, dir, authDir),
          authDir,
        );
  if (isNarrowMediatorCaps(effectiveCaps)) {
    // Claude Code's own end of turn closes the window of the human's word (turn-person.ts).
    if (life.event === "Stop" && sessionId && oracleEnginePath())
      recordDevTurnEnd(authDir, sessionId, new Date().toISOString());
    if (
      (life.event === "UserPromptSubmit" &&
        (life.harness !== "claude-code" || isClaudeHumanPrompt(life))) ||
      (life.event === "PreInvocation" && life.transcript_path)
    ) {
      const delegated =
        Boolean(life.delegated) ||
        isDelegatedHookPayload({
          cwd: dir,
          userPrompt: life.user_prompt,
          transcriptPath: life.transcript_path,
          delegated: life.delegated,
        });
      if (!delegated) {
        triggerDaemonMemorySync(engines, authDir, {
          cwd: dir,
          ...(sessionId ? { sessionId } : {}),
          trigger: "user_word",
          ...(life.user_prompt ? { userPrompt: life.user_prompt } : {}),
          ...(life.transcript_path ? { transcriptPath: life.transcript_path } : {}),
          delegated,
        });
      }
    } else if (
      (life.event === "Stop" || life.event === "SessionEnd") &&
      !life.stop_hook_active &&
      !life.continuation_active &&
      life.transcript_path
    ) {
      const delegated =
        Boolean(life.delegated) ||
        isDelegatedHookPayload({
          cwd: dir,
          transcriptPath: life.transcript_path,
          delegated: life.delegated,
        });
      if (!delegated) {
        triggerDaemonMemorySync(engines, authDir, {
          cwd: dir,
          ...(sessionId ? { sessionId } : {}),
          trigger: "session_end",
          leaf: life.leaf,
          adapter:
            life.harness === "claude-code"
              ? "claude"
              : life.harness === "antigravity"
                ? "agy"
                : life.harness === "dsh"
                  ? undefined
                  : life.harness,
          transcriptPath: life.transcript_path,
          delegated,
        });
      }
    }
  }

  if (
    req.harness === "antigravity" &&
    req.event === "PreInvocation" &&
    (req as SeamAgyHookRequest).context_restored &&
    !base.messages?.length &&
    isNarrowMediatorCaps(effectiveCaps)
  ) {
    const cover = ritualCover(dir, COVER, authDir);
    if (cover) {
      const reqLang: Lang | undefined = (LANGS as readonly string[]).includes(req.lang ?? "")
        ? (req.lang as Lang)
        : undefined;
      const capSet = parseCapSet(effectiveCaps);
      base = {
        ...base,
        messages: [
          wordsIn(ORACLE_WORDS, cover.lang ?? reqLang).oracleCompact({
            graph: cover.graph,
            holon: cover.holon,
            role: cover.role,
            hasSecretary: capSet.has("secretary") || capSet.has("collab"),
            hasOracle: true,
          }),
        ],
      };
    }
  }

  const mergedMessages = [
    ...new Set([
      ...(base.messages ?? []),
      ...sessionStartAgentsWarnings(life, dir, authDir),
      ...(evaluated?.messages ?? []),
    ]),
  ];
  return {
    ...base,
    ...evaluated,
    ...(mergedMessages.length ? { messages: mergedMessages } : {}),
    evaluated: true,
  };
}

/** The hook's answer with the rules of the stage its call opens; a refusal of ours stands first. */
export async function answerDaemonHook(
  engines: Map<string, BridgeSession>,
  attached: (id: string) => boolean,
  authDir: string,
  req: SeamHookRequest,
): Promise<SeamHookResponse> {
  const base = handleDaemonHook(engines, attached, authDir, req);
  if (base.decision === "deny" || base.stop) return base;
  const stage = await stageHook(engines, attached, req as SeamLifecycleHookRequest).catch(
    (): Partial<SeamHookResponse> => ({}),
  );
  const messages = [...(base.messages ?? []), ...(stage.messages ?? [])];
  return { ...base, ...stage, ...(messages.length ? { messages } : {}) };
}

function sessionStartAgentsWarnings(
  req: SeamLifecycleHookRequest,
  dir: string,
  authDir: string,
): string[] {
  if (req.event !== "SessionStart" || (req.source || "startup") === "compact") return [];
  const cover = ritualCover(dir, COVER, authDir);
  if (!cover) return [];
  const reqLang: Lang | undefined = (LANGS as readonly string[]).includes(req.lang ?? "")
    ? (req.lang as Lang)
    : undefined;
  const warning = repoAgentsBudgetWarning(dir, reqLang ?? forcedLang() ?? cover.lang, cover.root);
  return warning ? [warning] : [];
}
