// The 402 refusal of local and upstream mediators: opens the direct tools and says so shortly, the
// human's part once an episode (graph @nks/nks-dev: #13163 v5, #13190 v8, #13192; case №6540 [34]).
import { ORACLE_PATTERNS, ORACLE_WORDS, serverProtocol } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { scoped } from "../shared/scope.ts";
import { isDirectFallbackUnlocked, unlockDirectToolsOnQuota } from "./capabilities.ts";
import { hiddenToolsIn } from "./mediator-hidden.ts";
import {
  ModelFallbackExhaustedError,
  QuotaExhaustedError,
  type UsageSource,
  type UsageSurface,
} from "./oracle-router.ts";
import { finalizeUpstreamOracleReply, recordOracleTrace } from "./oracle-schemas.ts";
import { emit, log } from "./streams.ts";
import { type JsonRpcMessage } from "./types.ts";

const PLATFORM_QUOTA_RULES = new Set([
  "balance_out",
  "usage_quota_exhausted",
  "insufficient_balance",
]);

function extractErrorText(reply: JsonRpcMessage | null | undefined): string {
  if (!reply?.result?.isError) return "";
  const content = reply.result.content;
  return Array.isArray(content)
    ? content.map((c: { text?: string }) => String(c?.text ?? "")).join("\n")
    : "";
}

function hasPlatformQuotaMeta(reply: JsonRpcMessage, text: string): boolean {
  const refusalMeta = reply.result?._meta?.[serverProtocol.refusal] as
    { rule?: unknown } | undefined;
  const rule = typeof refusalMeta?.rule === "string" ? refusalMeta.rule.trim().toLowerCase() : "";
  return PLATFORM_QUOTA_RULES.has(rule) && !ORACLE_PATTERNS.byokModelFailure.test(text);
}

function matchesZeroWriteModelFailure(
  reply: JsonRpcMessage | null | undefined,
  text: string,
): boolean {
  if (!reply?.result?.isError) return false;
  if (ORACLE_PATTERNS.partialWriteFailure.test(text)) return false;
  if (!ORACLE_PATTERNS.zeroWriteModelFailure.test(text)) return false;
  return !hasPlatformQuotaMeta(reply, text);
}

function matchesPlatformQuotaReply(
  reply: JsonRpcMessage | null | undefined,
  text: string,
): boolean {
  if (!reply?.result?.isError) return false;
  if (ORACLE_PATTERNS.partialWriteFailure.test(text)) return false;
  if (matchesZeroWriteModelFailure(reply, text)) return false;
  if (ORACLE_PATTERNS.byokModelFailure.test(text)) return false;
  if (hasPlatformQuotaMeta(reply, text)) return true;
  const refusalMeta = reply.result._meta?.[serverProtocol.refusal];
  const metaText = refusalMeta ? JSON.stringify(refusalMeta) : "";
  return ORACLE_PATTERNS.quotaRefusal.test(`${text}\n${metaText}`);
}

export function isUpstreamQuotaReply(reply: JsonRpcMessage | null | undefined): boolean {
  const text = extractErrorText(reply);
  if (!matchesPlatformQuotaReply(reply, text)) return false;
  return !ORACLE_PATTERNS.hasByokGuidance.test(text);
}

export function isZeroWriteUpstreamModelFailure(reply: JsonRpcMessage | null | undefined): boolean {
  const text = extractErrorText(reply);
  const matched = matchesZeroWriteModelFailure(reply, text);
  if (matched)
    log("upstream mediator model failed with zero writes — falling back to local router");
  return matched;
}

export function oracleUsage(
  trigger: string | undefined,
  canWrite: boolean,
): { usageSource: UsageSource; usageSurface: UsageSurface } {
  const isBg = trigger === "user_word" || trigger === "session_end";
  return {
    usageSource: isBg ? "oracle.memory_sync" : canWrite ? "oracle.write" : "oracle.read",
    usageSurface: isBg ? "background" : "mcp",
  };
}

export function oracleQuotaTrace(
  session: string,
  trigger: string | undefined,
  showRefs: boolean,
  started: number,
): Record<string, unknown> {
  return {
    at: new Date().toISOString(),
    session,
    delegated: "nks-mcp",
    trigger,
    branch: "quota_exhausted",
    show_refs: showRefs,
    ms: Date.now() - started,
  };
}

type Mediator = "oracle" | "secretary";

/**
 * The episode of a run-out balance in this session (#13190). A mediator that answered and was then
 * refused begins a new one; the one still paused does not — a working oracle must not make every
 * refusal of a paused secretary news again.
 */
const episode = scoped(() => ({ paused: new Set<Mediator>(), answered: new Set<Mediator>() }));

/** Whether the human's part was already said for a refusal of this mediator. */
const toldBefore = (kind: Mediator): boolean =>
  episode.paused.size > 0 && !episode.answered.has(kind);

function noteTold(kind: Mediator): void {
  episode.answered.delete(kind);
  episode.paused.add(kind);
}

/** A mediator answered: its pause is over; the last one ends the episode. */
export function noteMediatorAnswered(kind: Mediator): void {
  if (episode.paused.delete(kind)) episode.answered.add(kind);
  if (!episode.paused.size) episode.answered.clear();
}

function unlockDirectToolsOnTerminalQuota(bgTrigger: boolean): boolean {
  if (!bgTrigger && unlockDirectToolsOnQuota()) {
    emit({ jsonrpc: "2.0", method: "notifications/tools/list_changed", params: {} });
  }
  return isDirectFallbackUnlocked();
}

export async function handleUpstreamQuotaReply(
  upstreamReply: JsonRpcMessage,
  id: JsonRpcMessage["id"],
  kind: Mediator,
  trace?: Record<string, unknown>,
): Promise<JsonRpcMessage | null> {
  const text = extractErrorText(upstreamReply);
  if (!matchesPlatformQuotaReply(upstreamReply, text)) return null;
  if (ORACLE_PATTERNS.hasByokGuidance.test(text)) {
    const bgTrigger = trace?.trigger === "user_word" || trace?.trigger === "session_end";
    const unlocked = unlockDirectToolsOnTerminalQuota(bgTrigger);
    // Nothing was opened (a satellite), yet the server's text sends to hidden tools (#14618).
    // A repeat within the episode is the bridge's one line, not the server's full text (#13190).
    if (toldBefore(kind) || (!unlocked && hiddenToolsIn(text).length))
      return quotaExhaustedReply(id, kind, trace);
    if (!bgTrigger) noteTold(kind);
    if (trace) recordOracleTrace(trace);
    const directNote = unlocked ? words(ORACLE_WORDS).directToolsUnlockedNote() : "";
    const finalText = directNote ? `${text.trimEnd()}\n\n${directNote}` : text;
    return {
      ...upstreamReply,
      id,
      result: {
        ...upstreamReply.result,
        isError: true,
        content: [{ type: "text", text: finalText }],
      },
    };
  }
  return quotaExhaustedReply(id, kind, trace);
}

export async function handleUpstreamOracleReply(
  upstreamReply: JsonRpcMessage | null,
  id: JsonRpcMessage["id"],
  opts: Parameters<typeof finalizeUpstreamOracleReply>[1],
): Promise<JsonRpcMessage | null> {
  if (!upstreamReply || isZeroWriteUpstreamModelFailure(upstreamReply)) return null;
  const quotaReply = await handleUpstreamQuotaReply(
    upstreamReply,
    id,
    "oracle",
    oracleQuotaTrace(opts.sessionKey, opts.trigger, opts.showRefs, opts.started),
  );
  if (quotaReply) return quotaReply;
  return finalizeUpstreamOracleReply(upstreamReply, opts);
}

export function quotaExhaustedReply(
  id: JsonRpcMessage["id"],
  kind: Mediator,
  trace?: Record<string, unknown>,
  byokErrors?: readonly string[],
): JsonRpcMessage {
  if (trace) recordOracleTrace(trace);
  const bgTrigger = trace?.trigger === "user_word" || trace?.trigger === "session_end";
  const unlocked = unlockDirectToolsOnTerminalQuota(bgTrigger);
  const repeated = toldBefore(kind);
  if (!bgTrigger) noteTold(kind); // a background call's answer reaches nobody
  const text = words(ORACLE_WORDS).quotaExhausted({ kind, byokErrors, unlocked, repeated });
  return {
    jsonrpc: "2.0",
    id,
    result: {
      isError: true,
      content: [{ type: "text", text }],
    },
  };
}

export async function mapOracleModelError(
  id: JsonRpcMessage["id"],
  e: unknown,
): Promise<JsonRpcMessage> {
  if (e instanceof QuotaExhaustedError)
    return quotaExhaustedReply(id, "oracle", undefined, e.byokErrors);
  const text =
    e instanceof ModelFallbackExhaustedError
      ? e.message
      : words(ORACLE_WORDS).noApi((e as Error).message);
  return { jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text }] } };
}
