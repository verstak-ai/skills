// HTTP completion helper for local oracle-engine ModelPort (graph @nks/nks-dev: #13164, #13312, #13565).
import { rowOf } from "../shared/api/door.ts";
import { chatCompletionOf, type ChatRequest, completeChat } from "../shared/api/models.ts";
import { CFG } from "./config.ts";
import type { ModelGenerateResult } from "./oracle-engine-api.d.mts";

function parseJson(raw: string): unknown {
  try {
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function safeTokenCount(v: unknown): number | null {
  return typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null;
}

function reasoningTokensOf(json: unknown): number {
  const usage = rowOf(rowOf(json)?.usage);
  const details = rowOf(usage?.completion_tokens_details);
  return safeTokenCount(details?.reasoning_tokens) ?? 0;
}

export async function sendEngineCompletion(
  base: string,
  body: ChatRequest,
  headers: Record<string, string>,
  disableThinking: boolean,
  signal: AbortSignal,
) {
  const timeout =
    typeof CFG.timeoutMs === "number" && CFG.timeoutMs > 0
      ? Math.min(CFG.timeoutMs, 90_000)
      : 90_000;
  const post = (thinkingOff: boolean) =>
    completeChat(base, thinkingOff ? { ...body, reasoning: { enabled: false } } : body, {
      headers,
      signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
    });
  const first = await post(disableThinking);
  return disableThinking && !first.ok && first.status === 400 ? post(false) : first;
}

function stripJsonFence(text: string): string {
  const trimmed = text.trim();
  const match = /^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i.exec(trimmed);
  return match ? match[1] : text;
}

export function parseEngineModelResult(
  rawBody: string,
  fallbackModel: string,
): ModelGenerateResult | null {
  const json = parseJson(rawBody);
  const parsed = chatCompletionOf(json);
  const rawText = parsed?.choices[0]?.message.content;
  if (typeof rawText !== "string" || !rawText.trim()) return null;
  const text = stripJsonFence(rawText);
  if (!text.trim()) return null;
  const inputTokens = safeTokenCount(parsed?.usage?.prompt_tokens);
  const rawCompletion = safeTokenCount(parsed?.usage?.completion_tokens);
  const outputTokens =
    rawCompletion === null ? null : Math.max(0, rawCompletion - reasoningTokensOf(json));
  return {
    text,
    model: parsed?.model || fallbackModel,
    usage: { inputTokens, outputTokens },
  };
}
