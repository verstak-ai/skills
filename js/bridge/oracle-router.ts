// Inference client over /models/v1 for the memory hook's filter (memory-sync.ts, #12994), and the
// bases, token and quota error shared across the bridge. No mediator call and no slot/backup model
// resolution run here — models and slots live in nks-agents (graph @nks/nks-dev: #1772, #4096, #14859, #14980).
import { envName, ORACLE_WORDS } from "../delivery/index.ts";
import { apiBase } from "../shared/api/door.ts";
import {
  type ChatCompletion,
  chatCompletionOf,
  type ChatMessage,
  completeChat,
  listModels,
} from "../shared/api/models.ts";
import { words } from "../shared/lang.ts";
import { envOf } from "../shared/scope.ts";
import { patShaOf } from "../shared/seam.ts";
import { ensureAuth } from "./auth.ts";
import { BUILD } from "./build.ts";
import { CFG } from "./config.ts";
import { apisOf } from "./realmapi.ts";
import { bearer } from "./transport.ts";

export type UsageSource = "oracle.classify" | "oracle.read" | "oracle.write" | "oracle.memory_sync";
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

const PINNED_ENV = "ORACLE_MODEL_DECISION";

interface DeadChatModelEntry {
  at: number;
  error: string;
  byokError?: string;
}

const catalogCache = new Map<string, { at: number; ids: Set<string> }>();
const deadChatModels = new Map<string, DeadChatModelEntry>();
const CATALOG_TTL_MS = 5 * 60_000;
const DEAD_HTTP_STATUSES = new Set([400, 401, 403, 404, 410]);
const LIMIT_REFUSAL_RE =
  /weekly\/monthly limit exhausted|limit exhausted|insufficient_quota|subscription_expired|quota_exceeded|rate_limit/i;
const DEAD_LIMIT_RE = /weekly\/monthly limit exhausted|subscription_expired|insufficient_quota/i;

const tokenCacheKey = (token: string): string => patShaOf(token) ?? "anon";

export function resetOracleRouterCaches(): void {
  catalogCache.clear();
  deadChatModels.clear();
}

function extractErrorDetail(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return "empty response";
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const err = parsed?.error;
    if (typeof err === "string" && err.trim()) return err.trim().slice(0, 220);
    if (err && typeof err === "object") {
      const obj = err as Record<string, unknown>;
      const msg = typeof obj.message === "string" ? obj.message.trim() : "";
      const code =
        typeof obj.code === "string"
          ? obj.code.trim()
          : typeof obj.type === "string"
            ? obj.type.trim()
            : "";
      if (msg && code && !msg.toLowerCase().includes(code.toLowerCase()))
        return `${code}: ${msg}`.slice(0, 220);
      if (msg || code) return (msg || code).slice(0, 220);
    }
    if (Array.isArray(parsed?.errors) && parsed.errors[0] && typeof parsed.errors[0] === "object") {
      const first = parsed.errors[0] as Record<string, unknown>;
      const msg = typeof first.message === "string" ? first.message.trim() : "";
      const rule = typeof first.rule === "string" ? first.rule.trim() : "";
      if (msg && rule && !msg.toLowerCase().includes(rule.toLowerCase()))
        return `${rule}: ${msg}`.slice(0, 220);
      if (msg || rule) return (msg || rule).slice(0, 220);
    }
    if (typeof parsed?.message === "string" && parsed.message.trim()) {
      return parsed.message.trim().slice(0, 220);
    }
  } catch {
    /* plain text body */
  }
  return trimmed.replace(/\s+/g, " ").slice(0, 220);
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

// Never scrape unselected `@provider/*` personal BYOK models from `/models/v1/models` (#13164, #14980):
// slot/backup resolution lives only in nks-agents; the bridge memory filter uses an explicit pin
// (`*_ORACLE_MODEL_DECISION`) or platform fast-flash models.
function platformFallbacks(available: Set<string> | null): string[] {
  if (!available?.size) return DEFAULT_FAST_FLASH.slice(0, 3);
  const matched = DEFAULT_FAST_FLASH.filter((id) => available.has(id));
  return matched.length ? matched : DEFAULT_FAST_FLASH.slice(0, 2);
}

export function decisionCandidates(available: Set<string> | null): string[] {
  const pinned = envOf(envName(PINNED_ENV))?.trim();
  const ordered = platformFallbacks(available);
  return pinned ? [...new Set([pinned, ...ordered])] : ordered;
}

export interface DecisionResult {
  completion: ChatCompletion;
  model: string;
  base: string;
}

export async function completeDecision(
  messages: ChatMessage[],
  opts: {
    sessionKey: string;
    maxTokens?: number;
    temperature?: number;
    usageSource?: UsageSource;
    usageSurface?: UsageSurface;
  },
): Promise<DecisionResult> {
  const token = await resolveBearer();
  if (!token) throw new Error("no active authorization token");
  const tokenKey = tokenCacheKey(token);
  const bases = oracleApiBases();
  const errors: string[] = [];
  const byokErrors: string[] = [];
  let sawPlatform402 = false;

  for (const base of bases) {
    const available = await catalogFor(base, token);
    const allCandidates = decisionCandidates(available);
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
      let res = await sendReq(true).catch((e: unknown) => {
        const detail = (e as Error).message || "network error";
        const entry = `${model} (${modelOriginLabel(model, LIMIT_REFUSAL_RE.test(detail))}, ${base}: ${detail})`;
        errors.push(entry);
        if (personal) byokErrors.push(entry);
        return null;
      });
      // Strict OpenAI-schema providers may reject optional thinking-control fields with HTTP 400 (#13254 v5);
      // retry once without them before treating the model as failed.
      if (res && !res.ok && res.status === 400) {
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
  throw new ModelFallbackExhaustedError(envName(PINNED_ENV), summary);
}
