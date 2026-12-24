// Per-session dialogue ledger, client_context packager, and clean visible-dialogue extractor
// for the graph oracle and its background safety memory hooks (graph @nks/nks-dev: #12952, #12993, #12994).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

import { COVER, envName, tool } from "../delivery/index.ts";
import { findBindingUpward, type FolderBindingData } from "../shared/binding.ts";
import { resolveMindListedRealm } from "../shared/mindslice.ts";
import { envOf, sessionCwd, sessionParentPid } from "../shared/scope.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { CFG } from "./config.ts";
import { sessionOfBridge } from "./holdrecord.ts";
import { peekPendingTurnForOracle, type PendingTurnWatermark } from "./memory-turn-ledger.ts";
import { type ActorTier, actorTier } from "./mind-fence.ts";
import { canonRealm } from "./realms.ts";
import { state } from "./transport.ts";

export type { ActorTier };

export type OracleTrigger = "tool" | "user_word" | "session_end";

export interface OracleCallOpts {
  trigger?: OracleTrigger;
  transcriptPath?: string;
  cwd?: string;
  authDir?: string;
  turnFingerprint?: string;
  /** the recorded turn a memory flush writes — only its bound person mark attests it (#13312) */
  turn?: PendingTurnWatermark;
  sessionId?: string;
  signal?: AbortSignal;
}

export interface OracleDialogueTurn {
  at: string;
  mode: string;
  model: string;
  intent: string;
  provenance?: string;
  readNodes: string[];
  writtenNodes: string[];
  answer: string;
}

export interface OracleSessionContext {
  sessionKey: string;
  harnessSessionId?: string | null;
  dir: string;
  binding: FolderBindingData;
  realm: string | null;
  holon: string | null;
  role: string | null;
  seat: string | null;
  history: OracleDialogueTurn[];
  gitSummary: string;
  transcriptTail: string;
  transcriptPresent: boolean;
  transcriptSawExec: boolean;
  transcriptHasUserTurn: boolean;
}

export type MediatorKind = "oracle" | "collab";

export interface OracleClientContext {
  graph?: string;
  holon?: string;
  role?: string;
  seat?: string;
  git_status?: string;
  transcript_tail?: string;
  saw_exec: boolean;
  session_id: string;
  trigger: OracleTrigger;
  turn_fingerprint?: string;
  mediator_chain?: MediatorKind[];
  actor_tier: ActorTier;
}

const MAX_MEDIATOR_HOPS = 2;

/** Normalize incoming `mediator_chain` (`#12984 v2`, `#13007`, `#13008`). */
export function parseMediatorChain(rawChain: unknown): MediatorKind[] {
  if (!Array.isArray(rawChain)) return [];
  return rawChain
    .map((x) => String(x).trim().toLowerCase())
    .filter((x): x is MediatorKind => x === "oracle" || x === "collab");
}

/** Mechanical circuit breaker preventing `oracle <-> collab` recursion loops (#13007, #13008). */
export function checkMediatorCircuitBreaker(
  chain: MediatorKind[],
  current: MediatorKind,
): { blocked: true; chainLabel: string } | { blocked: false; nextChain: MediatorKind[] } {
  if (chain.includes(current) || chain.length >= MAX_MEDIATOR_HOPS) {
    return { blocked: true, chainLabel: [...chain, current].join(" -> ") };
  }
  return { blocked: false, nextChain: [...chain, current] };
}

const MAX_TURNS = 10;
const TAIL_BYTES = 48_000;

export function oracleSessionKey(dir: string): string {
  const raw =
    envOf(envName("HARNESS_SESSION"))?.trim() ||
    envOf("BB_THREAD_ID")?.trim() ||
    `cwd:${dir}:${sessionParentPid()}`;
  return createHash("sha256").update(raw).digest("hex").slice(0, 24);
}

const ledgerPath = (key: string): string => join(CFG.authDir, "oracle-sessions", `${key}.json`);

export function loadOracleHistory(key: string): OracleDialogueTurn[] {
  try {
    const parsed = JSON.parse(readFileSync(ledgerPath(key), "utf8")) as {
      turns?: OracleDialogueTurn[];
    };
    return Array.isArray(parsed?.turns) ? parsed.turns.slice(-MAX_TURNS) : [];
  } catch {
    return [];
  }
}

export function saveOracleTurn(key: string, turn: OracleDialogueTurn): void {
  try {
    const dir = join(CFG.authDir, "oracle-sessions");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const turns = [...loadOracleHistory(key), turn].slice(-MAX_TURNS);
    const dest = ledgerPath(key);
    const tmp = `${dest}.tmp-${process.pid}`;
    writeFileSync(tmp, JSON.stringify({ turns }, null, 2) + "\n", { mode: 0o600 });
    renameSync(tmp, dest);
  } catch {
    /* non-fatal: session memory is best-effort */
  }
}

function readGitSummary(dir: string): string {
  try {
    const status = execFileSync("git", ["status", "--short", "-b"], {
      cwd: dir,
      encoding: "utf8",
      timeout: 800,
      windowsHide: true,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .trim()
      .split("\n")
      .slice(0, 16)
      .join("\n");
    return status ? status.slice(0, 900) : "";
  } catch {
    return "";
  }
}

function discoverClaudeProjectTranscript(dir: string, sess?: string): string | null {
  const slug = dir.replace(/[^a-zA-Z0-9]/g, "-");
  const folder = join(homedir(), ".claude", "projects", slug);
  try {
    if (!existsSync(folder)) return null;
    if (sess) {
      const exact = join(folder, `${sess}.jsonl`);
      if (existsSync(exact)) return exact;
    }
    let newestPath: string | null = null;
    let newestMtime = -1;
    for (const f of readdirSync(folder)) {
      if (!f.endsWith(".jsonl") || f.startsWith("agent-")) continue;
      const full = join(folder, f);
      const st = statSync(full);
      if (st.mtimeMs > newestMtime) {
        newestMtime = st.mtimeMs;
        newestPath = full;
      }
    }
    return newestPath;
  } catch {
    return null;
  }
}

function discoverTranscriptFile(explicitPath?: string, dir?: string): string | null {
  const fromArg = explicitPath?.trim();
  if (fromArg && existsSync(fromArg)) return fromArg;
  const explicit = envOf(envName("HARNESS_TRANSCRIPT"))?.trim();
  if (explicit && existsSync(explicit)) return explicit;
  const sess = envOf(envName("HARNESS_SESSION"))?.trim();
  if (sess) {
    const piRoot = join(homedir(), ".pi", "agent", "sessions");
    try {
      for (const sub of readdirSync(piRoot, { withFileTypes: true })) {
        if (!sub.isDirectory()) continue;
        const folder = join(piRoot, sub.name);
        const hit = readdirSync(folder).find((f) => f.includes(sess) && f.endsWith(".jsonl"));
        if (hit) return join(folder, hit);
      }
    } catch {
      /* session dir absent */
    }
  }
  return dir ? discoverClaudeProjectTranscript(dir, sess) : null;
}

export function readTranscriptTailBytes(path: string, maxBytes = TAIL_BYTES): string {
  try {
    const size = statSync(path).size;
    if (size <= 0) return "";
    const start = Math.max(0, size - maxBytes);
    const buf = Buffer.alloc(size - start);
    const fd = openSync(path, "r");
    try {
      readSync(fd, buf, 0, buf.length, start);
    } finally {
      closeSync(fd);
    }
    const text = buf.toString("utf8");
    return start > 0 ? text.slice(text.indexOf("\n") + 1) : text;
  } catch {
    return "";
  }
}

const INLINE_THINKING_RE = /<(?:thinking|reasoning)>[\s\S]*?<\/(?:thinking|reasoning)>/gi;

const isOracleToolName = (name: unknown): boolean =>
  typeof name === "string" && (name === tool("oracle") || name.endsWith(`__${tool("oracle")}`));

/** Extract strictly visible spoken text (stripping thinking blocks, tool_use, and tool_result). */
export function extractVisibleSpokenEntry(line: string): {
  role: "user" | "assistant";
  text: string;
  calledOracle: boolean;
  oracleCallIds?: string[];
} | null {
  try {
    const row = JSON.parse(line) as {
      type?: string;
      role?: string;
      isMeta?: boolean;
      isSidechain?: boolean;
      isCompactSummary?: boolean;
      isApiErrorMessage?: boolean;
      content?: unknown;
      message?: { role?: string; content?: unknown; stop_reason?: string };
    };
    if (row.isMeta || row.isSidechain || row.isCompactSummary || row.isApiErrorMessage) return null;
    const msg = row.message ?? row;
    const roleRaw = String(msg.role ?? row.type ?? "");
    if (roleRaw !== "user" && roleRaw !== "assistant") return null;
    const content = msg.content;
    let calledOracle = false;
    const oracleCallIds: string[] = [];
    let rawText = "";
    if (typeof content === "string") {
      rawText = content;
    } else if (Array.isArray(content)) {
      if (
        roleRaw === "user" &&
        content.some((b) => (b as { type?: string })?.type === "tool_result")
      ) {
        return null;
      }
      const chunks: string[] = [];
      for (const item of content) {
        const c = item as { type?: string; text?: string; name?: string; id?: string };
        if ((c.type === "tool_use" || c.type === "toolCall") && isOracleToolName(c.name)) {
          calledOracle = true;
          if (typeof c.id === "string" && c.id) oracleCallIds.push(c.id);
        }
        // Ignore thinking, reasoning, tool_use, toolCall, tool_result blocks completely (#12994).
        if (c.type === "text" && typeof c.text === "string") chunks.push(c.text);
      }
      rawText = chunks.join("\n");
    }
    const clean = rawText.replace(INLINE_THINKING_RE, "").trim();
    if (roleRaw === "user" && /^\s*<task-notification>/.test(clean)) return null;
    if (!clean && !calledOracle) return null;
    return {
      role: roleRaw,
      text: clean,
      calledOracle,
      ...(oracleCallIds.length ? { oracleCallIds } : {}),
    };
  } catch {
    return null;
  }
}

function summarizeMessageEntry(line: string): string | null {
  const spoken = extractVisibleSpokenEntry(line);
  if (spoken?.text) return `[${spoken.role}] ${spoken.text.slice(0, 380)}`;
  try {
    const row = JSON.parse(line) as {
      role?: string;
      content?: unknown;
      message?: { role?: string; content?: unknown };
    };
    const msg = row.message ?? row;
    if (String(msg.role ?? "") !== "assistant" || !Array.isArray(msg.content)) return null;
    const calls = msg.content
      .map((i) => i as { type?: string; name?: string; arguments?: unknown; input?: unknown })
      .filter(
        (c) =>
          (c.type === "toolCall" || c.type === "tool_use") &&
          typeof c.name === "string" &&
          !isOracleToolName(c.name),
      )
      .map((c) => `call:${c.name}(${JSON.stringify(c.arguments ?? c.input ?? {}).slice(0, 90)})`);
    return calls.length ? `[assistant] ${calls.join(" | ").slice(0, 400)}` : null;
  } catch {
    return null;
  }
}

const EXEC_TOOL_RE =
  /"name"\s*:\s*"(?:bash|sh|zsh|run_command|execute_command|terminal|shell|exec)"/i;

function readHarnessTranscriptWindow(
  explicitTranscript?: string,
  dir?: string,
): {
  tail: string;
  present: boolean;
  sawExec: boolean;
  hasUserTurn: boolean;
} {
  const file = discoverTranscriptFile(explicitTranscript, dir);
  if (!file) return { tail: "", present: false, sawExec: false, hasUserTurn: false };
  const raw = readTranscriptTailBytes(file);
  if (!raw) return { tail: "", present: true, sawExec: false, hasUserTurn: false };
  const sawExec = EXEC_TOOL_RE.test(raw);
  const rawLines = raw.split(/\r?\n/).filter(Boolean);
  const hasUserTurn = rawLines.some((l) => extractVisibleSpokenEntry(l)?.role === "user");
  const lines = rawLines.map(summarizeMessageEntry).filter((s): s is string => Boolean(s));
  return {
    tail: lines.slice(-6).join("\n").slice(-2400),
    present: true,
    sawExec,
    hasUserTurn,
  };
}

export function sameOracleRealm(a: string, b: string): boolean {
  const ra = a.trim().toLowerCase();
  const rb = b.trim().toLowerCase();
  if (/^r\d+$/.test(ra) && /^r\d+$/.test(rb) && ra !== rb) return false;
  const isMind = (r: string): boolean => r === "mind" || /^@[^/]+\/mind$/i.test(r);
  const na = resolveMindListedRealm(canonRealm(a) || a.trim());
  const nb = resolveMindListedRealm(canonRealm(b) || b.trim());
  if (!na || !nb) return false;
  if (isMind(na) !== isMind(nb)) return false;
  if (isMind(na)) return na === nb || na === "mind" || nb === "mind";
  if (na === nb) return true;
  if (na.startsWith("@") && nb.startsWith("@")) return false;
  // Unresolved short id in the workspace binding file before the realm-list cache is populated.
  if (/^r\d+$/.test(na) && nb.startsWith("@")) return true;
  if (/^r\d+$/.test(nb) && na.startsWith("@")) return true;
  if (!na.startsWith("@") && nb.endsWith(`/${na}`)) return true;
  if (!nb.startsWith("@") && na.endsWith(`/${nb}`)) return true;
  return false;
}

export function buildOracleContext(
  argRealm?: unknown,
  argCwd?: unknown,
  explicitTranscript?: string,
): OracleSessionContext {
  const dir = typeof argCwd === "string" && argCwd.trim() ? argCwd.trim() : sessionCwd();
  const sessionKey = oracleSessionKey(dir);
  const bound = findBindingUpward(dir, COVER, CFG.authDir);
  const binding = bound?.data ?? {};
  const explicitRealm = typeof argRealm === "string" && argRealm.trim() ? argRealm.trim() : null;
  const realm = explicitRealm ?? binding.graph ?? state.standing?.realm ?? null;
  const matchesBinding =
    !explicitRealm || Boolean(binding.graph && sameOracleRealm(explicitRealm, binding.graph));
  const standing =
    state.standing?.realm && realm && sameOracleRealm(realm, state.standing.realm)
      ? state.standing
      : null;
  const holon = matchesBinding ? (binding.holon ?? null) : null;
  // The held seat signs the call, so its role goes before the folder's (#14805).
  const role =
    (standing?.karta != null ? String(standing.karta).replace(/^#/, "") : null) ??
    (matchesBinding ? (binding.agent_role ?? null) : null);
  const seat = standing?.name ? `${standing.realm} #${standing.karta} ${standing.name}` : null;
  const tw = readHarnessTranscriptWindow(explicitTranscript, dir);
  const claudeTranscript = !sessionOfBridge()
    ? discoverClaudeProjectTranscript(dir, envOf(envName("HARNESS_SESSION"))?.trim())
    : null;
  const harnessSessionId =
    sessionOfBridge() || (claudeTranscript ? basename(claudeTranscript, ".jsonl") : null);
  return {
    sessionKey,
    harnessSessionId,
    dir,
    binding,
    realm,
    holon,
    role,
    seat,
    history: loadOracleHistory(sessionKey),
    gitSummary: readGitSummary(dir),
    transcriptTail: tw.tail,
    transcriptPresent: tw.present,
    transcriptSawExec: tw.sawExec,
    transcriptHasUserTurn: tw.hasUserTurn,
  };
}

export function extractInternalClientHints(existing: unknown): {
  cwd?: string;
  sessionId?: string;
} {
  if (!existing || typeof existing !== "object" || Array.isArray(existing)) return {};
  const obj = existing as { cwd?: unknown; session_id?: unknown };
  const cwd =
    typeof obj.cwd === "string" && obj.cwd.trim() && existsSync(obj.cwd.trim())
      ? obj.cwd.trim()
      : undefined;
  const sessionId =
    typeof obj.session_id === "string" && obj.session_id.trim() ? obj.session_id.trim() : undefined;
  return { ...(cwd ? { cwd } : {}), ...(sessionId ? { sessionId } : {}) };
}

/** Package local workspace and session context for upstream nks-mcp / nks-agents (#12984, #12993, #13137). */
export function buildClientContext(
  ctx: OracleSessionContext,
  trigger: OracleTrigger = "tool",
  existing?: unknown,
  opts?: { authDir?: string; turnFingerprint?: string; sessionId?: string },
): OracleClientContext {
  const prev =
    existing && typeof existing === "object" && !Array.isArray(existing)
      ? (existing as Partial<OracleClientContext> & { cwd?: unknown })
      : {};
  // Never trust `trigger`, `turn_fingerprint`, `actor_tier`, or internal `cwd` from caller-supplied
  // `client_context`: only bridge-internal state and runners (`opts`) may set them (#12994, #13003, #13137, #13173).
  const incomingChain = parseMediatorChain(prev.mediator_chain);
  const {
    mediator_chain: _rawChain,
    turn_fingerprint: _rawTurnFp,
    actor_tier: _rawActorTier,
    cwd: _rawCwd,
    ...restPrev
  } = prev;
  const effectiveAuthDir = opts?.authDir || CFG.authDir || authDirFromEnv();
  const rawPrevSid =
    typeof prev.session_id === "string" && prev.session_id.trim()
      ? prev.session_id.trim()
      : undefined;
  const ledgerSid = opts?.sessionId || ctx.harnessSessionId || rawPrevSid;
  const turnFingerprint =
    opts?.turnFingerprint ||
    (trigger === "tool" && ctx.dir
      ? peekPendingTurnForOracle(effectiveAuthDir, ctx.dir, ledgerSid)?.fingerprint
      : undefined);
  return {
    ...(ctx.realm ? { graph: ctx.realm } : {}),
    ...(ctx.holon ? { holon: ctx.holon } : {}),
    ...(ctx.role ? { role: ctx.role } : {}),
    ...(ctx.seat ? { seat: ctx.seat } : {}),
    ...(ctx.gitSummary ? { git_status: ctx.gitSummary } : {}),
    ...(ctx.transcriptTail ? { transcript_tail: ctx.transcriptTail } : {}),
    ...restPrev,
    ...(incomingChain.length ? { mediator_chain: incomingChain } : {}),
    ...(turnFingerprint ? { turn_fingerprint: turnFingerprint } : {}),
    saw_exec: typeof prev.saw_exec === "boolean" ? prev.saw_exec : ctx.transcriptSawExec,
    session_id: prev.session_id || ctx.sessionKey,
    trigger,
    actor_tier: actorTier(ctx.dir),
  };
}
