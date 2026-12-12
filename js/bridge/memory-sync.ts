// Background safety memory-hook engine (#12994): inspects the clean visible pair
// ("assistant's previous final spoken reply without thinking/tool logs + human's new word")
// on UserPromptSubmit/PreInvocation and the unrecorded tail on Stop/SessionEnd, filtering cheaply
// on the decision tier before committing durable decisions through the graph oracle.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { COVER, ID_PREFIX, ORACLE_PROMPTS, PRODUCT, tool, VERSION } from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import { sameDir } from "../shared/canon.ts";
import { canonFolder } from "../shared/folderreg.ts";
import { words } from "../shared/lang.ts";
import { spawnDetachedMemorySync } from "../shared/memory-hook-spawn.ts";
import { runIn } from "../shared/scope.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { callTool } from "./call.ts";
import { CFG, readArgs, setConfig } from "./config.ts";
import { startEngine } from "./engine.ts";
import { initializeSession } from "./initialize.ts";
import { runOracleCall } from "./oracle.ts";
import {
  extractVisibleSpokenEntry,
  oracleSessionKey,
  readTranscriptTailBytes,
} from "./oracle-context.ts";
import { extractJsonObject } from "./oracle-decision.ts";
import { completeWithTier } from "./oracle-router.ts";
import { ORACLE_TOOL_NAME } from "./oracle-tool.ts";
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
  trigger: "user_word" | "session_end";
  userPrompt?: string;
  previousAssistantReply?: string;
  transcriptPath?: string;
}

export interface ExtractedMemoryDialogue {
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

function markSeenFingerprint(authDir: string, fp: string): void {
  try {
    const dir = join(authDir, "oracle-sessions");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const next = [...new Set([...loadSeenFingerprints(authDir), fp])].slice(-MAX_SEEN);
    const dest = seenLedgerPath(authDir);
    const tmp = `${dest}.tmp-${process.pid}`;
    writeFileSync(tmp, `${JSON.stringify({ seen: next }, null, 2)}\n`, { mode: 0o600 });
    renameSync(tmp, dest);
  } catch {
    /* non-fatal */
  }
}

export function extractMemoryHookDialogue(req: MemorySyncRequest): ExtractedMemoryDialogue | null {
  const raw = req.transcriptPath ? readTranscriptTailBytes(req.transcriptPath) : "";
  const entries = raw
    .split(/\r?\n/)
    .filter(Boolean)
    .map(extractVisibleSpokenEntry)
    .filter((e): e is NonNullable<typeof e> => Boolean(e));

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
    if (!userWord || userWord.length < 4 || userWord.startsWith("/")) return null;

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
    if (u.length < 4 || u.startsWith("/")) return null;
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
  let lastUserIdx = -1;
  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i]?.role === "user" && entries[i]?.text) {
      lastUserIdx = i;
      break;
    }
  }
  if (lastUserIdx < 0) return null;
  const calledOracleSinceUser = entries.slice(lastUserIdx + 1).some((e) => e.calledOracle);
  if (calledOracleSinceUser) return null;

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
  return { fingerprint, snippet: tail };
}

export async function executeMemorySync(req: MemorySyncRequest): Promise<boolean> {
  const authDir = req.authDir || CFG.authDir || authDirFromEnv();
  const bound = findBindingUpward(req.cwd, { ...COVER, noMigrate: true }, authDir);
  const realm = bound?.data.graph;
  if (!realm) return false;

  const dialogue = extractMemoryHookDialogue(req);
  if (!dialogue) return false;
  if (loadSeenFingerprints(authDir).includes(dialogue.fingerprint)) return false;

  const sessionKey = oracleSessionKey(req.cwd);
  const cls = await completeWithTier(
    "decision",
    [
      { role: "system", content: words(ORACLE_PROMPTS).memoryHookFilter(req.trigger) },
      { role: "user", content: dialogue.snippet },
    ],
    { sessionKey, maxTokens: 320, temperature: 0 },
  );
  markSeenFingerprint(authDir, dialogue.fingerprint);

  const parsed = extractJsonObject(cls.completion.choices[0]?.message.content ?? "");
  if (parsed?.should_record !== true) return false;
  const what = typeof parsed.what === "string" ? parsed.what.trim() : "";
  if (!what) return false;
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
  if (!state.standing && role && realm !== "mind") {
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
      { trigger: req.trigger, transcriptPath: req.transcriptPath, cwd: req.cwd },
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

/** Non-blocking daemon-side dispatch using a matching live session scope when present. */
export function triggerDaemonMemorySync(
  engines: Map<string, BridgeSession>,
  authDir: string,
  req: MemorySyncRequest,
): void {
  let picked: BridgeSession | null = null;
  for (const engine of engines.values()) {
    if (!engine.scope || !engine.origin) continue;
    if (sameDir(engine.origin.cwd, req.cwd)) {
      picked = engine;
      if (runIn(engine.scope, () => Boolean(state.standing))) break;
    }
  }
  if (picked?.scope) {
    void runIn(picked.scope, () => executeMemorySync({ ...req, authDir })).catch(() => {});
    return;
  }
  // Never start an engine or timers in the daemon's root scope: spawn a short-lived detached worker.
  spawnDetachedMemorySync({ ...req, authDir });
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
