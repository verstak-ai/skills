// A Claude Code hook names its session to the bridges of its own harness process (graph
// @nks/nks-dev, node #12751). Claude Code raises its bridge directly (`node <bridge>`), so the
// bridge's parent pid — told in the seam hello — is the Claude Code process; every hook of that
// process runs below it, through a shell or not, so that pid is among the hook's ancestors. Only
// sessions with an attached thin bridge count: a detached one may outlive its harness, and its
// parent pid may be reused. Every match takes the id — two bridges of one process serve one
// session; none — nothing is guessed. Any later hook names it again, idempotently.
import { runIn, sessionParentPid } from "../shared/scope.ts";
import { type SeamHookResponse, type SeamSessionHookRequest } from "../shared/seam.ts";
import { isClaudeHumanPrompt } from "../shared/turnend.ts";
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";
import { signHeldRecord } from "./holdkeep.ts";
import { noteHarnessSession, sessionOfBridge } from "./holdrecord.ts";
import { runPersonSaid } from "./person-said.ts";
import { type BridgeSession } from "./session.ts";
import { log } from "./streams.ts";
import { usagePlace } from "./usage.ts";

/** Claude Code's handshake name. */
const CLAUDE_CODE = "claude-code";
/** The api's longest harness session id (holdrecord.ts channelSession). */
const MAX_ID = 128;

export { isClaudeHumanPrompt };

export function handleSessionHook(
  engines: Map<string, BridgeSession>,
  attached: (id: string) => boolean,
  req: SeamSessionHookRequest,
): SeamHookResponse {
  const id = typeof req.session_id === "string" ? req.session_id.trim() : "";
  const above = new Set(
    (Array.isArray(req.ancestors) ? req.ancestors : []).filter(
      (p) => Number.isSafeInteger(p) && p > 1,
    ),
  );
  if (!id || id.length > MAX_ID || !above.size) return { bound: false };
  let named = 0;
  const seated: BridgeSession[] = [];
  for (const [sid, engine] of engines) {
    if (!engine.scope || !attached(sid)) continue;
    runIn(engine.scope, () => {
      if (harnessName() !== CLAUDE_CODE || !above.has(sessionParentPid())) return;
      named++;
      const current = sessionOfBridge();
      if (!CFG.satellite && (!current || current === id) && usagePlace()) seated.push(engine);
      if (current === id || (current && req.event === "UserPromptSubmit")) return;
      noteHarnessSession(id);
      signHeldRecord();
      log(`Claude Code named its session ${id} (${req.event} hook) — the seats carry it from now`);
    });
  }
  if (
    req.event === "UserPromptSubmit" &&
    isClaudeHumanPrompt(req) &&
    !req.delegated &&
    seated.length === 1 &&
    seated[0].scope
  ) {
    void runIn(seated[0].scope, () =>
      runPersonSaid({ jsonrpc: "2.0", method: "", params: {} }),
    ).catch(() => {});
  }
  return { bound: named > 0, named };
}
