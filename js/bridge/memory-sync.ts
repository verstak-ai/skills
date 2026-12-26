// Background safety memory-hook engine (#12994, #13031, #13135, #13137): captures the clean
// visible pair ("assistant's previous final spoken reply without thinking/tool logs + human's new
// word") as a deferred turn watermark on UserPromptSubmit (Claude Code, pi before_agent_start) and
// OpenCode prompt hooks, and flushes unanswered turns on Stop/SessionEnd (Claude Code, pi
// agent_end/session_shutdown) and OpenCode turn-end/session-end hooks.
import { createHash } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  COVER,
  ID_PREFIX,
  ORACLE_PROMPTS,
  PRODUCT,
  SPAWN_LINE,
  tool,
  VERSION,
} from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import { sameDir } from "../shared/canon.ts";
import { canonFolder } from "../shared/folderreg.ts";
import { words } from "../shared/lang.ts";
import { isDelegatedHookPayload, spawnDetachedMemorySync } from "../shared/memory-hook-spawn.ts";
import type { Adapter, Evidence } from "../shared/oracle-evidence.ts";
import { runIn } from "../shared/scope.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { callTool } from "./call.ts";
import { CFG, readArgs, setConfig } from "./config.ts";
import { startEngine } from "./engine.ts";
import { sessionOfBridge } from "./holdrecord.ts";
import { initializeSession } from "./initialize.ts";
import { entriesCalledOracleSinceLastUser, readTranscriptWindow } from "./memory-transcript.ts";
import {
  consumePendingTurn,
  type PendingTurnWatermark,
  swapPendingTurnWatermark,
  withFileLock,
} from "./memory-turn-ledger.ts";
import { type ActorTier, actorTier } from "./mind-fence.ts";
import { runOracleCall } from "./oracle.ts";
import { oracleSessionKey } from "./oracle-context.ts";
import { latestDevPersonMark } from "./oracle-engine.ts";
import { parseEvents } from "./oracle-events.ts";
import { completeDecision } from "./oracle-router.ts";
import { ORACLE_TOOL_NAME } from "./oracle-tool.ts";
import { resolveOwnMindAddress } from "./ownmind.ts";
import { registerMove, seatOfPlace } from "./ratelimit.ts";
import { registerByCall } from "./registergate.ts";
import type { BridgeSession } from "./session.ts";
import { letGo, post, state } from "./transport.ts";

async function ensureMemoryMcpSession(): Promise<void> {
  if (state.sessionId) return;
  if (!state.initParams) {
    initializeSession({
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: `${PRODUCT}-memory-sync`, version: VERSION },
    });
  }
  const id = `${ID_PREFIX}memsync-init-${++state.reinitCounter}`;
  await post(
    { jsonrpc: "2.0", id, method: "initialize", params: state.initParams },
    () => {},
    true,
  );
}

export interface MemorySyncRequest {
  cwd: string;
  authDir?: string;
  serverUrl?: string;
  sessionId?: string;
  trigger: "user_word" | "session_end";
  userPrompt?: string;
  previousAssistantReply?: string;
  transcriptPath?: string;
  adapter?: Adapter;
  leaf?: string;
  delegated?: boolean;
}

export interface ExtractedMemoryDialogue {
  evidence?: Evidence;
  fingerprint: string;
  snippet: string;
}

const MAX_SEEN = 64;

const seenLedgerPath = (authDir: string): string =>
  join(authDir, "oracle-sessions", "memory-hook-seen.json");

function loadSeenFingerprints(authDir: string): string[] {
  try {
    const parsed = JSON.parse(readFileSync(seenLedgerPath(authDir), "utf8")) as { seen?: unknown };
    return Array.isArray(parsed?.seen) ? parsed.seen.map(String).slice(-MAX_SEEN) : [];
  } catch {
    return [];
  }
}

function writeSeenFingerprintsUnlocked(authDir: string, next: string[]): void {
  try {
    const dest = seenLedgerPath(authDir);
    const nonce = Math.random().toString(36).slice(2, 8);
    const tmp = `${dest}.tmp-${process.pid}-${nonce}`;
    writeFileSync(tmp, `${JSON.stringify({ seen: next }, null, 2)}\n`, { mode: 0o600 });
    renameSync(tmp, dest);
  } catch {
    /* non-fatal */
  }
}

function markSeenFingerprints(authDir: string, fps: (string | undefined)[]): void {
  const valid = fps.filter((fp): fp is string => Boolean(fp));
  if (!valid.length) return;
  withFileLock(join(authDir, "oracle-sessions"), `${seenLedgerPath(authDir)}.lock`, () => {
    const next = [...new Set([...loadSeenFingerprints(authDir), ...valid])].slice(-MAX_SEEN);
    writeSeenFingerprintsUnlocked(authDir, next);
  });
}

/** Synchronously claim `primaryFp` (and any secondary aliases) before awaiting HTTP (#13135). */
function claimUnseenFingerprints(
  authDir: string,
  primaryFp: string,
  extraFps: (string | undefined)[] = [],
): boolean {
  const validExtras = extraFps.filter((fp): fp is string => Boolean(fp));
  return withFileLock(join(authDir, "oracle-sessions"), `${seenLedgerPath(authDir)}.lock`, () => {
    const seen = loadSeenFingerprints(authDir);
    if (seen.includes(primaryFp)) {
      if (validExtras.some((fp) => !seen.includes(fp))) {
        writeSeenFingerprintsUnlocked(
          authDir,
          [...new Set([...seen, ...validExtras])].slice(-MAX_SEEN),
        );
      }
      return false;
    }
    const next = [...new Set([...seen, primaryFp, ...validExtras])].slice(-MAX_SEEN);
    writeSeenFingerprintsUnlocked(authDir, next);
    return true;
  });
}

function transcriptCalledOracleSinceLastUser(transcriptPath?: string): boolean {
  if (!transcriptPath) return false;
  const { entries, failedToolIds } = readTranscriptWindow(transcriptPath);
  return entriesCalledOracleSinceLastUser(entries, failedToolIds);
}

export function extractMemoryHookDialogue(req: MemorySyncRequest): ExtractedMemoryDialogue | null {
  if (isDelegatedHookPayload(req)) return null;
  const { raw, lastUserId, entries, failedToolIds } = readTranscriptWindow(req.transcriptPath);

  const dirKey = canonFolder(req.cwd);

  if (req.trigger === "user_word") {
    const explicitPrompt = req.userPrompt?.trim() ?? "";
    let userWord = explicitPrompt;
    let assistantCutoff = entries.length;
    if (!userWord) {
      for (let i = entries.length - 1; i >= 0; i--) {
        const entry = entries[i];
        if (entry?.role === "user" && entry.text) {
          userWord = entry.text;
          assistantCutoff = i;
          break;
        }
      }
    } else {
      // Exclude trailing copy of the exact same user message if already flushed to transcript.
      if (entries.at(-1)?.role === "user" && entries.at(-1)?.text === userWord) {
        assistantCutoff = entries.length - 1;
      }
    }
    if (
      !userWord ||
      userWord.length < 4 ||
      userWord.startsWith("/") ||
      userWord.startsWith(SPAWN_LINE)
    )
      return null;

    let lastAssistant = req.previousAssistantReply?.trim() ?? "";
    if (!lastAssistant) {
      for (let i = assistantCutoff - 1; i >= 0; i--) {
        const entry = entries[i];
        if (entry?.role === "assistant" && entry.text) {
          lastAssistant = entry.text;
          break;
        }
      }
    }
    const snippet = [
      lastAssistant
        ? `Assistant's previous final spoken reply:\n${lastAssistant.slice(-1600)}`
        : "",
      `Human's new message:\n${userWord.slice(0, 1600)}`,
    ]
      .filter(Boolean)
      .join("\n\n");
    const fingerprint = createHash("sha256")
      .update(`${dirKey}::user_word::${lastAssistant.slice(-400)}::${userWord}`)
      .digest("hex")
      .slice(0, 24);
    return { fingerprint, snippet };
  }

  // session_end / Stop: accept in-memory turn pair (OpenCode) or JSONL transcript tail.
  if (!entries.length && req.userPrompt?.trim()) {
    const u = req.userPrompt.trim();
    if (u.length < 4 || u.startsWith("/") || u.startsWith(SPAWN_LINE)) return null;
    const a = req.previousAssistantReply?.trim() ?? "";
    const tail = [`[user] ${u.slice(0, 900)}`, a ? `[assistant] ${a.slice(0, 900)}` : ""]
      .filter(Boolean)
      .join("\n\n");
    const fingerprint = createHash("sha256")
      .update(`${dirKey}::session_end::${tail}`)
      .digest("hex")
      .slice(0, 24);
    return { fingerprint, snippet: tail };
  }
  if (!entries.some((e) => e.role === "user" && e.text.length >= 4)) return null;
  if (entriesCalledOracleSinceLastUser(entries, failedToolIds)) return null;

  const tail = entries
    .filter((e) => Boolean(e.text))
    .slice(-4)
    .map((e) => `[${e.role}] ${e.text.slice(0, 900)}`)
    .join("\n\n");
  if (!tail) return null;
  const fingerprint = createHash("sha256")
    .update(`${dirKey}::session_end::${tail}`)
    .digest("hex")
    .slice(0, 24);
  // Same immutable window as the dialogue. A saved watermark never borrows a later turn.
  const evidence =
    req.adapter && req.sessionId
      ? parseEvents(req.adapter, req.sessionId, raw, req.leaf)
      : undefined;
  return {
    fingerprint,
    snippet: tail,
    ...(evidence && evidence.turn === lastUserId ? { evidence } : {}),
  };
}

/** The graph a recorded word goes to: confirmed own mind for personal items, else the bound project's. */
export function memoryTarget(
  target: unknown,
  project: string | undefined,
  mind: string | null,
  tier: ActorTier = actorTier(),
): string | null {
  if (target === "mind") return tier === "root" ? mind : null;
  return project || null;
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function flushMemoryCandidate(
  authDir: string,
  req: MemorySyncRequest,
  dialogue: ExtractedMemoryDialogue | PendingTurnWatermark,
  trigger: "user_word" | "session_end",
  extraFingerprints: (string | undefined)[] = [],
): Promise<boolean> {
  const tier = actorTier(req.cwd);
  if (tier !== "root") return false;
  const bound = findBindingUpward(req.cwd, { ...COVER, noMigrate: true }, authDir);
  const project = bound?.data.graph;
  let mind: string | null = null;
  if (!claimUnseenFingerprints(authDir, dialogue.fingerprint, extraFingerprints)) return false;

  const sessionKey = oracleSessionKey(req.cwd);
  const cls = await completeDecision(
    [
      { role: "system", content: words(ORACLE_PROMPTS).memoryHookFilter(trigger) },
      { role: "user", content: dialogue.snippet },
    ],
    {
      sessionKey,
      maxTokens: 320,
      temperature: 0,
      usageSource: "oracle.memory_sync",
      usageSurface: "background",
    },
  );

  const parsed = extractJsonObject(cls.completion.choices[0]?.message.content ?? "");
  if (parsed?.should_record !== true) return false;
  const what = typeof parsed.what === "string" ? parsed.what.trim() : "";
  if (!what) return false;
  // Routing (#13150): the human's own step-by-step ways and preferences go to mind, never to the
  // project's graph; confirm the account's own mind before writing there, even in a bound folder.
  if (parsed.target_realm === "mind" && tier === "root" && !mind) {
    mind = await resolveOwnMindAddress();
  }
  const realm = memoryTarget(parsed.target_realm, project, mind, tier);
  if (!realm) return false;
  const why =
    typeof parsed.why === "string" && parsed.why.trim()
      ? parsed.why.trim()
      : "Safety memory persistence of confirmed human decision";
  const provenance =
    typeof parsed.provenance === "string" && parsed.provenance.trim()
      ? parsed.provenance.trim()
      : "Human word in session dialogue";

  await ensureMemoryMcpSession();
  // Ensure attributed write without touching or hijacking the parent session's CHANNEL_SOCKET:
  // register a distinct ephemeral hook seat under the folder's agent_role when no seat is held yet.
  const role = bound?.data.agent_role?.trim();
  let registeredTempSeat = false;
  if (!state.standing && role && realm === project) {
    const place = { realm, karta: role, name: "memhook" };
    await registerByCall(registerMove("once"), seatOfPlace(place, false), place)
      .then((ans) => {
        registeredTempSeat = !ans.isError;
      })
      .catch(() => {});
  }
  try {
    const reply = await runOracleCall(
      {
        jsonrpc: "2.0",
        id: `memory-hook-${dialogue.fingerprint}`,
        method: "tools/call",
        params: {
          name: ORACLE_TOOL_NAME,
          arguments: { what, why, provenance, realm },
        },
      },
      {
        trigger,
        transcriptPath: req.transcriptPath,
        evidence: "createdAt" in dialogue ? undefined : dialogue.evidence,
        cwd: req.cwd,
        authDir,
        turnFingerprint: dialogue.fingerprint,
        ...("createdAt" in dialogue ? { turn: dialogue } : {}),
        sessionId: req.sessionId,
      },
    );
    return !reply.result?.isError;
  } finally {
    if (registeredTempSeat && role) {
      await callTool(tool("channel"), {
        realm,
        karta: role,
        action: "revoke",
        channel: "standing",
        standing: "memhook",
      }).catch(() => {});
    }
  }
}

export async function executeMemorySync(req: MemorySyncRequest): Promise<boolean> {
  if (actorTier(req.cwd) !== "root" || isDelegatedHookPayload(req)) return false;
  const authDir = req.authDir || CFG.authDir || authDirFromEnv();
  if (req.trigger === "user_word") {
    const dialogue = extractMemoryHookDialogue(req);
    if (!dialogue) {
      const stale = consumePendingTurn(authDir, req.cwd, req.sessionId);
      if (stale && !stale.calledOracle) {
        return await flushMemoryCandidate(authDir, req, stale, "user_word");
      }
      return false;
    }
    const staleUnanswered = swapPendingTurnWatermark(
      authDir,
      req.cwd,
      dialogue,
      req.sessionId,
      (openedAfter) => latestDevPersonMark(authDir, req.sessionId, openedAfter),
    );
    if (staleUnanswered) {
      return await flushMemoryCandidate(authDir, req, staleUnanswered, "user_word");
    }
    return false;
  }

  const pending = consumePendingTurn(authDir, req.cwd, req.sessionId);
  if (transcriptCalledOracleSinceLastUser(req.transcriptPath)) return false;
  const transcriptDialogue = extractMemoryHookDialogue(req);
  if (pending?.calledOracle) {
    markSeenFingerprints(authDir, [pending.fingerprint, transcriptDialogue?.fingerprint]);
    return false;
  }
  const candidate = pending ?? transcriptDialogue;
  if (!candidate) return false;
  return await flushMemoryCandidate(
    authDir,
    req,
    candidate,
    "session_end",
    pending ? [transcriptDialogue?.fingerprint] : [],
  );
}

/** Non-blocking daemon-side dispatch using a matching live session scope when present. */
export function triggerDaemonMemorySync(
  engines: Map<string, BridgeSession>,
  authDir: string,
  req: MemorySyncRequest,
): void {
  const delegated = Boolean(req.delegated) || isDelegatedHookPayload(req);
  if (delegated) return;
  if (req.sessionId) {
    for (const engine of engines.values()) {
      if (!engine.scope) continue;
      const sid = runIn(engine.scope, () => sessionOfBridge());
      if (sid && sid === req.sessionId) {
        if (runIn(engine.scope, () => actorTier(req.cwd) !== "root")) return;
        void runIn(engine.scope, () =>
          executeMemorySync({ ...req, authDir, delegated: false }),
        ).catch(() => {});
        return;
      }
    }
  }
  let picked: BridgeSession | null = null;
  for (const engine of engines.values()) {
    if (!engine.scope || !engine.origin) continue;
    if (!sameDir(engine.origin.cwd, req.cwd)) continue;
    const eligible = runIn(engine.scope, () => {
      if (actorTier(req.cwd) !== "root") return false;
      const boundSid = sessionOfBridge();
      if (req.sessionId && boundSid !== req.sessionId) return false;
      return true;
    });
    if (!eligible) continue;
    picked = engine;
    if (runIn(engine.scope, () => Boolean(state.standing))) break;
  }
  if (picked?.scope) {
    void runIn(picked.scope, () => executeMemorySync({ ...req, authDir, delegated: false })).catch(
      () => {},
    );
    return;
  }
  // Never start an engine or timers in the daemon's root scope: spawn a short-lived detached worker.
  spawnDetachedMemorySync({ ...req, authDir, delegated: false });
}

/** CLI entry (`node bridge memory-sync`) reading JSON payload from stdin for detached hook runs. */
export async function runMemorySyncCli(argv: string[]): Promise<void> {
  try {
    const chunks: Buffer[] = [];
    if (!process.stdin.isTTY) {
      for await (const c of process.stdin)
        chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(String(c)));
    }
    const raw = Buffer.concat(chunks).toString("utf8").trim();
    if (!raw) return;
    const req = JSON.parse(raw) as MemorySyncRequest;
    const authDir = req.authDir || authDirFromEnv();
    const args = ["--auth-dir", authDir, ...argv];
    if (req.serverUrl && !argv.length) args.push(req.serverUrl);
    const cfg = readArgs(args);
    setConfig(cfg);
    startEngine(cfg);
    try {
      await executeMemorySync({ ...req, authDir: cfg.authDir });
    } finally {
      await letGo("memory-sync").catch(() => {});
    }
  } catch {
    /* background safety hook never crashes or writes noise */
  }
  process.exit(0);
}
