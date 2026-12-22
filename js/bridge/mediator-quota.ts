// Gentle 402 quota refusal helper for local and upstream mediators: fetches per-service helper
// token usage once with a short fail-open timeout and formats human BYOK + subscription guidance
// (graph @nks/nks-dev: #13163 v5, #13190, #13192; case №6540 [34]).
import {
  type HelperServiceCounts,
  type MediatorHelperUsage,
  ORACLE_PATTERNS,
  ORACLE_WORDS,
  serverProtocol,
} from "../delivery/index.ts";
import { myServiceUsage, type ServiceUsageItem } from "../shared/api/money.ts";
import { words } from "../shared/lang.ts";
import { BUILD } from "./build.ts";
import { isDirectFallbackUnlocked, unlockDirectToolsOnQuota } from "./capabilities.ts";
import { CFG } from "./config.ts";
import {
  ModelFallbackExhaustedError,
  oracleApiBases,
  QuotaExhaustedError,
  resolveBearer,
  type UsageSource,
  type UsageSurface,
} from "./oracle-router.ts";
import { finalizeUpstreamOracleReply, recordOracleTrace } from "./oracle-schemas.ts";
import { emit, log } from "./streams.ts";
import { type JsonRpcMessage } from "./types.ts";

const USAGE_TIMEOUT_MS = 2_500;

const emptyCounts = (): HelperServiceCounts => ({
  totalTokens: 0,
  platformTokens: 0,
  byokTokens: 0,
  amount: 0,
});

function addItem(dst: HelperServiceCounts, it: ServiceUsageItem): void {
  const plat = Math.max(0, it.tokens_in) + Math.max(0, it.tokens_out);
  const byok = Math.max(0, it.byok_tokens_in) + Math.max(0, it.byok_tokens_out);
  dst.platformTokens += plat;
  dst.byokTokens += byok;
  dst.totalTokens += plat + byok;
  dst.amount += Math.max(0, it.amount);
}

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

export async function fetchMediatorHelperUsage(): Promise<MediatorHelperUsage | null> {
  const token = await resolveBearer().catch(() => null);
  if (!token) return null;
  const deadline = Date.now() + USAGE_TIMEOUT_MS;
  for (const base of oracleApiBases()) {
    const left = deadline - Date.now();
    if (left <= 100) break;
    const res = await myServiceUsage(base, {
      headers: {
        authorization: `Bearer ${token}`,
        "user-agent": `${CFG.clientName}/${BUILD}`,
      },
      signal: AbortSignal.timeout(left),
    }).catch(() => null);
    if (!res?.ok) continue;
    const parsed = await res.json().catch(() => null);
    if (!parsed) continue;
    const oracle = emptyCounts();
    const secretary = emptyCounts();
    for (const item of parsed.items) {
      const s = item.service.toLowerCase();
      if (s === "oracle" || s.startsWith("oracle.")) addItem(oracle, item);
      else if (
        s === "secretary" ||
        s.startsWith("secretary.") ||
        s === "collab" ||
        s.startsWith("collab.")
      ) {
        addItem(secretary, item);
      }
    }
    return { oracle, secretary };
  }
  return null;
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

function unlockDirectToolsOnTerminalQuota(bgTrigger: boolean): boolean {
  if (!bgTrigger && unlockDirectToolsOnQuota()) {
    emit({ jsonrpc: "2.0", method: "notifications/tools/list_changed", params: {} });
  }
  return isDirectFallbackUnlocked();
}

export async function handleUpstreamQuotaReply(
  upstreamReply: JsonRpcMessage,
  id: JsonRpcMessage["id"],
  kind: "oracle" | "secretary",
  trace?: Record<string, unknown>,
): Promise<JsonRpcMessage | null> {
  const text = extractErrorText(upstreamReply);
  if (!matchesPlatformQuotaReply(upstreamReply, text)) return null;
  if (ORACLE_PATTERNS.hasByokGuidance.test(text)) {
    if (trace) recordOracleTrace(trace);
    const bgTrigger = trace?.trigger === "user_word" || trace?.trigger === "session_end";
    const unlocked = unlockDirectToolsOnTerminalQuota(bgTrigger);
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

export async function quotaExhaustedReply(
  id: JsonRpcMessage["id"],
  kind: "oracle" | "secretary",
  trace?: Record<string, unknown>,
  byokErrors?: readonly string[],
): Promise<JsonRpcMessage> {
  if (trace) recordOracleTrace(trace);
  const bgTrigger = trace?.trigger === "user_word" || trace?.trigger === "session_end";
  const unlocked = unlockDirectToolsOnTerminalQuota(bgTrigger);
  const usage = await fetchMediatorHelperUsage();
  const text = words(ORACLE_WORDS).quotaExhausted(kind, usage, byokErrors, unlocked);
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
