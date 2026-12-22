// Decision router and multi-tier inference client over /models/v1 for the local graph oracle
// (graph @nks/nks-dev, nodes #1772, #4096, #12953, #12955, #12956).
import { envName, ORACLE_WORDS } from "../delivery/index.ts";
import { apiBase } from "../shared/api/door.ts";
import {
  type ChatCompletion,
  chatCompletionOf,
  type ChatMessage,
  type ChatToolDef,
  type CompanionProfile,
  completeChat,
  listModels,
  myCompanion,
} from "../shared/api/models.ts";
import { words } from "../shared/lang.ts";
import { envOf } from "../shared/scope.ts";
import { patShaOf } from "../shared/seam.ts";
import { ensureAuth } from "./auth.ts";
import { BUILD } from "./build.ts";
import { CFG } from "./config.ts";
import { extractErrorDetail, slotPairFor } from "./oracle-slots.ts";
import { apisOf } from "./realmapi.ts";
import { bearer } from "./transport.ts";

export type ModelTier = "decision" | "flash" | "craft" | "critique" | "architect";
export type UsageSource =
  | "oracle.classify"
  | "oracle.read"
  | "oracle.write"
  | "oracle.memory_sync"
  | "secretary.triage"
  | "secretary.case_op";
export type UsageSurface = "mcp" | "background";

export class QuotaExhaustedError extends Error {
  readonly status = 402;
  readonly byokErrors: readonly string[];
  constructor(message = "usage_quota_exhausted", byokErrors: readonly string[] = []) {
    super(message);
    this.name = "QuotaExhaustedError";
    this.byokErrors = byokErrors;
  }
}

export class ModelFallbackExhaustedError extends Error {
  readonly tierEnvVar: string;
  readonly failures: string;
  constructor(tierEnvVar: string, failures: string) {
    super(words(ORACLE_WORDS).modelFallbackExhausted(tierEnvVar, failures));
    this.name = "ModelFallbackExhaustedError";
    this.tierEnvVar = tierEnvVar;
    this.failures = failures;
  }
}

// Per #1772 v12 and #4097 v5, every `@<provider>/<model>` identifier in `/models/v1/models`
// belongs to a personal BYOK provider of the caller; platform identifiers never carry `@`.
export function isPersonalByokModel(id: string): boolean {
  return /^@[^/\s]+\/\S+/.test(id.trim());
}

const DEFAULT_FAST_FLASH = [
  "qwen3.7-flash",
  "qwen4-35b-a3b-noreason",
  "deepseek-v4.1-flash",
  "deepseek-4.1-flash",
  "glm-5.3-flash",
];

const TIER_PREFERENCES: Record<ModelTier, string[]> = {
  decision: [...DEFAULT_FAST_FLASH],
  flash: [...DEFAULT_FAST_FLASH],
  craft: [...DEFAULT_FAST_FLASH, "gpt-6.1-terra", "claude-sonnet-5-5"],
  critique: [...DEFAULT_FAST_FLASH, "claude-sonnet-5-5", "gpt-6.1-sol", "gemini-4-carbon-medium"],
  architect: [...DEFAULT_FAST_FLASH, "claude-opus-5-5", "claude-sonnet-5-5", "gpt-6.1-sol"],
};

const TIER_ENV: Record<ModelTier, string> = {
  decision: "ORACLE_MODEL_DECISION",
  flash: "ORACLE_MODEL_FLASH",
  craft: "ORACLE_MODEL_CRAFT",
  critique: "ORACLE_MODEL_CRITIQUE",
  architect: "ORACLE_MODEL_ARCHITECT",
};

interface DeadChatModelEntry {
  at: number;
  error: string;
  byokError?: string;
}

const catalogCache = new Map<string, { at: number; ids: Set<string> }>();
const companionCache = new Map<string, { at: number; profile: CompanionProfile | null }>();
const deadChatModels = new Map<string, DeadChatModelEntry>();
const CATALOG_TTL_MS = 5 * 60_000;
const COMPANION_TTL_MS = 60_000;
const DEAD_HTTP_STATUSES = new Set([400, 401, 403, 404, 410]);
const LIMIT_REFUSAL_RE =
  /weekly\/monthly limit exhausted|limit exhausted|insufficient_quota|subscription_expired|quota_exceeded|rate_limit/i;
const DEAD_LIMIT_RE = /weekly\/monthly limit exhausted|subscription_expired|insufficient_quota/i;

const tokenCacheKey = (token: string): string => patShaOf(token) ?? "anon";

export function resetOracleRouterCaches(): void {
  catalogCache.clear();
  companionCache.clear();
  deadChatModels.clear();
}

function modelOriginLabel(model: string, trippedLimit: boolean): string {
  const m = /^(@[^/\s]+)\/\S+/.exec(model.trim());
  return words(ORACLE_WORDS).modelOriginLabel(m ? m[1] : null, trippedLimit);
}

function parseJson(raw: string): unknown {
  try {
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

export function oracleApiBases(): string[] {
  const out: string[] = [];
  const explicit = envOf(envName("ORACLE_API_BASE"))?.trim();
  if (explicit) out.push(explicit.replace(/\/+$/, ""));
  for (const b of apisOf()) out.push(b);
  if (CFG.serverUrl.includes("://mcp.")) {
    out.push(apiBase(CFG.serverUrl.replace("://mcp.", "://app.")));
  }
  out.push(apiBase(CFG.serverUrl));
  return [...new Set(out)];
}

export async function resolveBearer(): Promise<string | null> {
  const cur = bearer();
  if (cur) return cur;
  const refreshed = await ensureAuth(null, { interactive: false }).catch(() => null);
  return refreshed?.access_token ?? bearer();
}

async function catalogFor(base: string, token: string): Promise<Set<string> | null> {
  const cacheKey = `${base}::${tokenCacheKey(token)}`;
  const cached = catalogCache.get(cacheKey);
  if (cached && Date.now() - cached.at < CATALOG_TTL_MS) return cached.ids;
  const res = await listModels(base, {
    headers: {
      authorization: `Bearer ${token}`,
      "user-agent": `${CFG.clientName}/${BUILD}`,
    },
    signal: AbortSignal.timeout(8_000),
  }).catch(() => null);
  if (!res?.ok) return null;
  const list = await res.json();
  if (!list?.data.length) return null;
  const ids = new Set(list.data.map((m) => m.id));
  catalogCache.set(cacheKey, { at: Date.now(), ids });
  return ids;
}

async function companionFor(
  base: string,
  token: string,
): Promise<{ profile: CompanionProfile | null }> {
  const cacheKey = `${base}::${tokenCacheKey(token)}`;
  const cached = companionCache.get(cacheKey);
  if (cached && Date.now() - cached.at < COMPANION_TTL_MS) {
    return { profile: cached.profile };
  }
  const res = await myCompanion(base, {
    headers: {
      authorization: `Bearer ${token}`,
      "user-agent": `${CFG.clientName}/${BUILD}`,
    },
    signal: AbortSignal.timeout(4_000),
  }).catch(() => null);
  if (!res?.ok) {
    return { profile: null };
  }
  const profile = await res.json().catch(() => null);
  companionCache.set(cacheKey, { at: Date.now(), profile });
  return { profile };
}

export { slotPairFor };

// Never scrape unselected `@provider/*` personal BYOK models from `/models/v1/models` (#13164 v14):
// personal models enter the queue only when explicitly pinned (`*_ORACLE_MODEL_<TIER>`) or
// chosen in the caller's `/models/v1/me/companion` slot.
function orderedTierFallbacks(tier: ModelTier, available: Set<string> | null): string[] {
  const prefs = TIER_PREFERENCES[tier];
  const platformPrefs = prefs.filter((id) => !isPersonalByokModel(id));
  if (!available || !available.size)
    return (platformPrefs.length ? platformPrefs : prefs).slice(0, 3);
  const matchedPlatform = platformPrefs.filter((id) => available.has(id));
  return matchedPlatform.length ? matchedPlatform : platformPrefs.slice(0, 2);
}

export function candidatesForTier(
  tier: ModelTier,
  available: Set<string> | null,
  opts?: {
    companionFetched?: boolean;
    slot?: { primary: string | null; backup: string | null };
  },
): string[] {
  const pinned = envOf(envName(TIER_ENV[tier]))?.trim();
  const ordered = orderedTierFallbacks(tier, available);
  const slot = opts?.slot;
  const head: string[] = [];
  if (pinned) head.push(pinned);
  if (slot?.primary) head.push(slot.primary);
  else if (slot?.backup && ordered.length > 0 && !isPersonalByokModel(ordered[0])) {
    // When primary is "site default" (null) and backup is set (#13164 v11), try the primary
    // platform default first and place the chosen backup immediately behind it so a 402 steps straight to backup.
    head.push(ordered[0]);
  }
  if (slot?.backup) head.push(slot.backup);
  return [...new Set([...head, ...ordered])];
}

export interface TierCompletionResult {
  completion: ChatCompletion;
  model: string;
  base: string;
}

export async function completeWithTier(
  tier: ModelTier,
  messages: ChatMessage[],
  opts: {
    tools?: ChatToolDef[];
    sessionKey: string;
    maxTokens?: number;
    temperature?: number;
    usageSource?: UsageSource;
    usageSurface?: UsageSurface;
  },
): Promise<TierCompletionResult> {
  const token = await resolveBearer();
  if (!token) throw new Error("no active authorization token");
  const tokenKey = tokenCacheKey(token);
  const bases = oracleApiBases();
  const errors: string[] = [];
  const byokErrors: string[] = [];
  let sawPlatform402 = false;

  for (const base of bases) {
    const [available, companion] = await Promise.all([
      catalogFor(base, token),
      companionFor(base, token),
    ]);
    const slot = slotPairFor(companion.profile, tier, opts.usageSource);
    const allCandidates = candidatesForTier(tier, available, { slot });
    const skippedErrors: string[] = [];
    const skippedByokErrors: string[] = [];
    const liveCandidates: string[] = [];
    for (const m of allCandidates) {
      const dead = deadChatModels.get(`${base}::${tokenKey}::${m}`);
      if (dead && Date.now() - dead.at <= CATALOG_TTL_MS) {
        skippedErrors.push(dead.error);
        if (dead.byokError) skippedByokErrors.push(dead.byokError);
      } else {
        liveCandidates.push(m);
      }
    }
    const models = liveCandidates.length ? liveCandidates : allCandidates;
    if (liveCandidates.length) {
      errors.push(...skippedErrors);
      byokErrors.push(...skippedByokErrors);
    }
    let basePlatform402 = false;
    let baseSawPlatform402 = false;
    // Never clamp max_tokens below 1024 (#13254 v5): default-thinking models (e.g. deepseek-v4.1-flash-1214,
    // qwen3.7-flash) emit reasoning_content before content and otherwise starve small budgets (160/320).
    const effectiveMaxTokens = opts.maxTokens ? Math.max(opts.maxTokens, 1024) : undefined;
    const disableThinking =
      (tier === "decision" ||
        tier === "flash" ||
        opts.usageSource === "oracle.classify" ||
        opts.usageSource === "secretary.triage") &&
      !opts.tools?.length;
    for (const model of models) {
      const personal = isPersonalByokModel(model);
      const deadKey = `${base}::${tokenKey}::${model}`;
      if (basePlatform402 && !personal) continue;
      const headers: Record<string, string> = {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "user-agent": `${CFG.clientName}/${BUILD}`,
        "x-session-id": opts.sessionKey,
        ...(opts.usageSource
          ? {
              "x-nks-usage-source": opts.usageSource,
              "x-nks-usage-surface": opts.usageSurface ?? "mcp",
            }
          : {}),
      };
      const baseReq = {
        model,
        messages,
        ...(opts.tools?.length ? { tools: opts.tools, tool_choice: "auto" as const } : {}),
        temperature: opts.temperature ?? 0.1,
        ...(effectiveMaxTokens ? { max_tokens: effectiveMaxTokens } : {}),
      };
      const sendReq = (withThinkingOff: boolean) =>
        completeChat(
          base,
          withThinkingOff ? { ...baseReq, reasoning: { enabled: false } } : baseReq,
          {
            headers,
            signal: AbortSignal.timeout(Math.min(CFG.timeoutMs, 90_000)),
          },
        );
      let res = await sendReq(disableThinking).catch((e: unknown) => {
        const detail = (e as Error).message || "network error";
        const entry = `${model} (${modelOriginLabel(model, LIMIT_REFUSAL_RE.test(detail))}, ${base}: ${detail})`;
        errors.push(entry);
        if (personal) byokErrors.push(entry);
        return null;
      });
      // Strict OpenAI-schema providers may reject optional thinking-control fields with HTTP 400 (#13254 v5);
      // retry once without them before treating the model as failed.
      if (disableThinking && res && !res.ok && res.status === 400) {
        res = await sendReq(false).catch((e: unknown) => {
          const detail = (e as Error).message || "network error";
          const entry = `${model} (${modelOriginLabel(model, LIMIT_REFUSAL_RE.test(detail))}, ${base}: ${detail})`;
          errors.push(entry);
          if (personal) byokErrors.push(entry);
          return null;
        });
      }
      if (!res) continue;
      if (!res.ok) {
        const rawBody = await res.text().catch(() => "");
        const detail = extractErrorDetail(rawBody);
        const trippedLimit =
          res.status === 402 ||
          res.status === 429 ||
          LIMIT_REFUSAL_RE.test(rawBody) ||
          LIMIT_REFUSAL_RE.test(detail);
        const entry = `${model} (${modelOriginLabel(model, trippedLimit)}, HTTP ${res.status}: ${detail})`;
        errors.push(entry);
        if (personal) byokErrors.push(entry);
        if (res.status === 402 && !personal) {
          sawPlatform402 = true;
          baseSawPlatform402 = true;
          basePlatform402 = true;
          continue;
        }
        if (
          DEAD_HTTP_STATUSES.has(res.status) ||
          (personal && res.status === 402) ||
          DEAD_LIMIT_RE.test(rawBody) ||
          DEAD_LIMIT_RE.test(detail)
        ) {
          deadChatModels.set(deadKey, {
            at: Date.now(),
            error: entry,
            ...(personal ? { byokError: entry } : {}),
          });
        }
        continue;
      }
      const rawBody = await res.text().catch(() => "");
      const rawJson = parseJson(rawBody);
      const parsed = chatCompletionOf(rawJson);
      const nonStarved = parsed?.choices?.some(
        (c) =>
          !(
            c.finish_reason === "length" &&
            !c.message.content?.trim() &&
            !c.message.tool_calls?.length
          ),
      );
      if (parsed?.choices?.length && nonStarved) {
        deadChatModels.delete(deadKey);
        return { completion: parsed, model: parsed.model || model, base };
      }
      const hasJsonError = Boolean(
        rawJson && typeof rawJson === "object" && ("error" in rawJson || "errors" in rawJson),
      );
      const emptyLabel = words(ORACLE_WORDS).modelEmptyChoices();
      const detail = hasJsonError ? extractErrorDetail(rawBody) : emptyLabel;
      const trippedLimit = LIMIT_REFUSAL_RE.test(rawBody) || LIMIT_REFUSAL_RE.test(detail);
      const entry = hasJsonError
        ? `${model} (${modelOriginLabel(model, trippedLimit)}, HTTP ${res.status}: ${detail})`
        : `${model} (${modelOriginLabel(model, false)}: ${emptyLabel})`;
      if (DEAD_LIMIT_RE.test(rawBody) || DEAD_LIMIT_RE.test(detail)) {
        deadChatModels.set(deadKey, {
          at: Date.now(),
          error: entry,
          ...(personal ? { byokError: entry } : {}),
        });
      }
      errors.push(entry);
      if (personal) byokErrors.push(entry);
    }
    if (baseSawPlatform402) break;
  }
  if (sawPlatform402) {
    throw new QuotaExhaustedError(errors.join("; ") || "usage_quota_exhausted", byokErrors);
  }
  const summary = errors.join("; ") || words(ORACLE_WORDS).noRoutableModel();
  throw new ModelFallbackExhaustedError(envName(TIER_ENV[tier]), summary);
}
