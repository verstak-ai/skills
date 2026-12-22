// Role-based ModelPort for local oracle-engine bundles (graph @nks/nks-dev: #13164, #13312, #13357, #13449).
import { type CompanionProfile, myCompanion } from "../shared/api/models.ts";
import { BUILD } from "./build.ts";
import { CFG } from "./config.ts";
import { type OracleTrigger } from "./oracle-context.ts";
import type { ModelPort, ModelSlotRole } from "./oracle-engine-api.d.mts";
import { parseEngineModelResult, sendEngineCompletion } from "./oracle-engine-http.ts";
import {
  isPersonalByokModel,
  oracleApiBases,
  QuotaExhaustedError,
  resolveBearer,
  type UsageSource,
  type UsageSurface,
} from "./oracle-router.ts";
import { extractErrorDetail, roleQueueFor } from "./oracle-slots.ts";

const ROLE_USAGE_SOURCE: Record<ModelSlotRole, UsageSource> = {
  classifier: "oracle.classify",
  oracle_read: "oracle.read",
  oracle: "oracle.write",
};
const DEAD_HTTP_STATUSES = new Set([400, 401, 403, 404, 410]);
const DEAD_LIMIT_RE = /weekly\/monthly limit exhausted|subscription_expired|insufficient_quota/i;
const isModelSlotRole = (v: unknown): v is ModelSlotRole =>
  v === "classifier" || v === "oracle_read" || v === "oracle";

export function engineModelPort(sessionKey: string, trigger?: OracleTrigger): ModelPort {
  const companionByBase = new Map<string, { fetched: boolean; profile: CompanionProfile | null }>();
  const deadByBase = new Map<string, Set<string>>();
  const platform402Bases = new Set<string>();
  const isBg = trigger === "user_word" || trigger === "session_end";
  const usageSurface: UsageSurface = isBg ? "background" : "mcp";

  async function companionFor(base: string, token: string, signal: AbortSignal) {
    const cached = companionByBase.get(base);
    if (cached) return cached;
    const res = await myCompanion(base, {
      headers: { authorization: `Bearer ${token}`, "user-agent": `${CFG.clientName}/${BUILD}` },
      signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]),
    }).catch((e: unknown) => {
      if (signal.aborted) throw e;
      return null;
    });
    const profile = res?.ok ? await res.json().catch(() => null) : null;
    const entry = { fetched: profile !== null, profile };
    companionByBase.set(base, entry);
    return entry;
  }

  return {
    async generate(request, signal) {
      if (!isModelSlotRole(request.role))
        throw new Error(`unsupported model role: ${String(request.role)}`);
      signal.throwIfAborted();
      const token = await resolveBearer();
      if (!token) throw new Error("no active authorization token");
      const usageSource: UsageSource =
        isBg && request.role === "oracle" ? "oracle.memory_sync" : ROLE_USAGE_SOURCE[request.role];
      const disableThinking = request.role === "classifier";
      const [errors, byokErrors]: [string[], string[]] = [[], []];
      const recordErr = (entry: string, personal: boolean): void => {
        errors.push(entry);
        if (personal) byokErrors.push(entry);
      };
      let [sawPlatform402, sawConfiguredBase, sawFetchedCompanion] = [false, false, false];
      const headers = {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "user-agent": `${CFG.clientName}/${BUILD}`,
        "x-session-id": sessionKey,
        "x-nks-usage-source": usageSource,
        "x-nks-usage-surface": usageSurface,
      };
      const messages = [
        {
          role: "system" as const,
          content: `${request.system}\nOutput compact single-line raw JSON (no indentation, no markdown fences, no prose) matching this schema: ${JSON.stringify(request.outputSchema)}`,
        },
        { role: "user" as const, content: JSON.stringify(request.input) },
      ];

      for (const base of oracleApiBases()) {
        signal.throwIfAborted();
        const companion = await companionFor(base, token, signal);
        if (!companion.fetched) continue;
        sawFetchedCompanion = true;
        const queue = roleQueueFor(companion.profile, request.role);
        if (!queue.length) continue;
        sawConfiguredBase = true;
        const dead = deadByBase.get(base) ?? new Set<string>();
        deadByBase.set(base, dead);
        for (const model of queue.filter((m) => !dead.has(m))) {
          signal.throwIfAborted();
          const personal = isPersonalByokModel(model);
          if (platform402Bases.has(base) && !personal) {
            sawPlatform402 = true;
            recordErr(`${model} (skipped: platform 402 on base)`, false);
            continue;
          }
          const maxTokens = request.maxOutputTokens;
          const res = await sendEngineCompletion(
            base,
            { model, messages, max_tokens: maxTokens },
            headers,
            disableThinking,
            signal,
          ).catch((e: unknown) => {
            if (signal.aborted) throw e;
            recordErr(`${model}: ${(e as Error).message || "network error"}`, personal);
            return null;
          });
          if (!res) continue;
          const rawBody = await res.text().catch((e: unknown) => {
            if (signal.aborted) throw e;
            return "";
          });
          if (!res.ok) {
            recordErr(`${model} (HTTP ${res.status}: ${extractErrorDetail(rawBody)})`, personal);
            if (res.status === 402 && !personal) {
              sawPlatform402 = true;
              platform402Bases.add(base);
              continue;
            }
            if (
              DEAD_HTTP_STATUSES.has(res.status) ||
              (personal && res.status === 402) ||
              DEAD_LIMIT_RE.test(rawBody)
            )
              dead.add(model);
            continue;
          }
          const ok = parseEngineModelResult(rawBody, model);
          if (ok) return ok;
          recordErr(`${model}: ${extractErrorDetail(rawBody)}`, personal);
          if (DEAD_LIMIT_RE.test(rawBody)) dead.add(model);
        }
        if (platform402Bases.has(base)) break;
      }
      if (sawPlatform402)
        throw new QuotaExhaustedError(errors.join("; ") || "usage_quota_exhausted", byokErrors);
      if (sawFetchedCompanion && !sawConfiguredBase)
        throw new Error(`unconfigured model role ${request.role}: no slot or default configured`);
      throw new Error(`model role ${request.role} unavailable: ${errors.join("; ") || "no base"}`);
    },
  };
}
