// Decision router and multi-tier inference client over /models/v1 for the local graph oracle
// (graph @nks/nks-dev, nodes #1772, #4096, #12953, #12955, #12956).
import { envName } from "../delivery/index.ts";
import { apiBase } from "../shared/api/door.ts";
import {
  type ChatCompletion,
  type ChatMessage,
  type ChatToolDef,
  completeChat,
  listModels,
} from "../shared/api/models.ts";
import { envOf } from "../shared/scope.ts";
import { ensureAuth } from "./auth.ts";
import { BUILD } from "./build.ts";
import { CFG } from "./config.ts";
import { apisOf } from "./realmapi.ts";
import { bearer } from "./transport.ts";

export type ModelTier = "decision" | "flash" | "craft" | "critique" | "architect";

const DEFAULT_FAST_FLASH = [
  "deepseek-v4.1-flash",
  "@fluence/deepseek/deepseek-v4.1-flash",
  "deepseek-4.1-flash",
  "glm-5.3-flash",
  "@z.ai/glm-5.3-flash",
  "@justprosh/glm-5.3-flash",
  "@fluence/z-ai/glm-5.3-flash",
];

const TIER_PREFERENCES: Record<ModelTier, string[]> = {
  decision: [...DEFAULT_FAST_FLASH],
  flash: [...DEFAULT_FAST_FLASH],
  craft: [
    ...DEFAULT_FAST_FLASH,
    "@justprosh/gpt-6.1-terra",
    "gpt-6.1-terra",
    "@justprosh/claude-sonnet-5-5",
    "claude-sonnet-5-5",
  ],
  critique: [
    ...DEFAULT_FAST_FLASH,
    "@justprosh/claude-sonnet-5-5",
    "claude-sonnet-5-5",
    "@justprosh/gpt-6.1-sol",
    "gpt-6.1-sol",
    "@justprosh/gemini-4-carbon-medium",
  ],
  architect: [
    ...DEFAULT_FAST_FLASH,
    "@justprosh/claude-opus-5-5",
    "claude-opus-5-5",
    "@justprosh/claude-sonnet-5-5",
    "@justprosh/gpt-6.1-sol",
  ],
};

const TIER_ENV: Record<ModelTier, string> = {
  decision: "ORACLE_MODEL_DECISION",
  flash: "ORACLE_MODEL_FLASH",
  craft: "ORACLE_MODEL_CRAFT",
  critique: "ORACLE_MODEL_CRITIQUE",
  architect: "ORACLE_MODEL_ARCHITECT",
};

const catalogCache = new Map<string, { at: number; ids: Set<string> }>();
const deadChatModels = new Map<string, number>();
const CATALOG_TTL_MS = 5 * 60_000;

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

async function resolveBearer(): Promise<string | null> {
  const cur = bearer();
  if (cur) return cur;
  const refreshed = await ensureAuth(null, { interactive: false }).catch(() => null);
  return refreshed?.access_token ?? bearer();
}

async function catalogFor(base: string, token: string): Promise<Set<string> | null> {
  const cached = catalogCache.get(base);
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
  catalogCache.set(base, { at: Date.now(), ids });
  return ids;
}

function candidatesForTier(tier: ModelTier, available: Set<string> | null): string[] {
  const pinned = envOf(envName(TIER_ENV[tier]))?.trim();
  if (pinned) return [pinned];
  const prefs = TIER_PREFERENCES[tier];
  if (!available || !available.size) return prefs.slice(0, 3);
  const matched = prefs.filter((id) => available.has(id));
  if (matched.length) return matched;
  const bySuffix = prefs.flatMap((want) => {
    const bare = want.replace(/^@[^/]+\//, "");
    return [...available].filter((have) => have === bare || have.endsWith(`/${bare}`));
  });
  return bySuffix.length ? [...new Set(bySuffix)] : prefs.slice(0, 2);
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
  },
): Promise<TierCompletionResult> {
  const token = await resolveBearer();
  if (!token) throw new Error("no active authorization token");
  const bases = oracleApiBases();
  const errors: string[] = [];

  for (const base of bases) {
    const available = await catalogFor(base, token);
    const models = candidatesForTier(tier, available).filter((m) => {
      const deadAt = deadChatModels.get(`${base}::${m}`);
      return !deadAt || Date.now() - deadAt > CATALOG_TTL_MS;
    });
    for (const model of models) {
      const res = await completeChat(
        base,
        {
          model,
          messages,
          ...(opts.tools?.length ? { tools: opts.tools, tool_choice: "auto" as const } : {}),
          temperature: opts.temperature ?? 0.1,
          ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
        },
        {
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
            "user-agent": `${CFG.clientName}/${BUILD}`,
            "x-session-id": opts.sessionKey,
          },
          signal: AbortSignal.timeout(Math.min(CFG.timeoutMs, 90_000)),
        },
      ).catch((e: unknown) => {
        errors.push(`${base} (${model}): ${(e as Error).message}`);
        return null;
      });
      if (!res) break;
      if (!res.ok) {
        const body = (await res.text().catch(() => "")).slice(0, 180);
        errors.push(`${model}@HTTP ${res.status}: ${body}`);
        if (res.status === 400 || res.status === 404) {
          deadChatModels.set(`${base}::${model}`, Date.now());
          continue;
        }
        if ([422, 429, 502, 503].includes(res.status)) continue;
        break;
      }
      const parsed = await res.json();
      if (parsed?.choices?.length)
        return { completion: parsed, model: parsed.model || model, base };
      errors.push(`${model}: empty choices`);
    }
  }
  throw new Error(errors.join("; ") || "no routable model answered");
}
