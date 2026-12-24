// The models area of the api, /models/v1: the inference catalog and OpenAI-compatible chat
// completions (graph @nks/nks-dev, nodes #1772, #4096, #4097, #12640, #12838).
import { type Answer, areaRoot, type Init, read, rowOf } from "./door.ts";

/** One model entry from GET /models/v1/models. */
export interface ModelEntry {
  id: string;
  owned_by?: string;
}

/** The inference catalog returned by GET /models/v1/models. */
export interface ModelsList {
  data: ModelEntry[];
}

/** A function tool call emitted by an assistant message. */
export interface ChatToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

/** One message in a chat completions request or response. */
export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: ChatToolCall[];
  tool_call_id?: string;
  name?: string;
}

/** One function tool definition passed to POST /models/v1/chat/completions. */
export interface ChatToolDef {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

/** Request payload for POST /models/v1/chat/completions (#1772, #13254). */
export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  tools?: ChatToolDef[];
  tool_choice?: "auto" | "none";
  temperature?: number;
  max_tokens?: number;
  reasoning?: { enabled: boolean };
  chat_template_kwargs?: { enable_thinking: boolean };
}

/** Token usage counters returned by POST /models/v1/chat/completions. */
export interface ChatUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

/** Parsed response of POST /models/v1/chat/completions. */
export interface ChatCompletion {
  id?: string;
  model?: string;
  choices: {
    message: ChatMessage;
    finish_reason?: string | null;
  }[];
  usage?: ChatUsage;
}

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);

export function modelsListOf(v: unknown): ModelsList | null {
  const row = rowOf(v);
  const raw = Array.isArray(v) ? v : row?.data;
  if (!Array.isArray(raw)) return null;
  const data: ModelEntry[] = [];
  for (const item of raw) {
    const x = rowOf(item);
    const id = str(x?.id);
    if (id) data.push({ id, ...(str(x?.owned_by) ? { owned_by: str(x?.owned_by) } : {}) });
  }
  return { data };
}

function toolCallOf(v: unknown): ChatToolCall | null {
  const x = rowOf(v);
  const fn = rowOf(x?.function);
  const id = str(x?.id);
  const name = str(fn?.name);
  const args = typeof fn?.arguments === "string" ? fn.arguments : null;
  if (!id || !name || args === null) return null;
  return { id, type: "function", function: { name, arguments: args } };
}

export function chatCompletionOf(v: unknown): ChatCompletion | null {
  const x = rowOf(v);
  if (!Array.isArray(x?.choices)) return null;
  const choices: ChatCompletion["choices"] = [];
  for (const c of x.choices) {
    const cr = rowOf(c);
    const mr = rowOf(cr?.message);
    if (!mr) continue;
    const calls = Array.isArray(mr.tool_calls)
      ? mr.tool_calls.map(toolCallOf).filter((tc): tc is ChatToolCall => tc !== null)
      : undefined;
    choices.push({
      finish_reason: cr?.finish_reason === null ? null : str(cr?.finish_reason),
      message: {
        role: (str(mr.role) as ChatMessage["role"]) ?? "assistant",
        content: mr.content === null ? null : (str(mr.content) ?? null),
        ...(calls?.length ? { tool_calls: calls } : {}),
      },
    });
  }
  const ur = rowOf(x.usage);
  return {
    id: str(x.id),
    model: str(x.model),
    choices,
    ...(ur
      ? {
          usage: {
            prompt_tokens: num(ur.prompt_tokens),
            completion_tokens: num(ur.completion_tokens),
            total_tokens: num(ur.total_tokens),
          },
        }
      : {}),
  };
}

/** One primary + backup model pair for a helper slot (#13161, #13164). */
export interface CompanionModelSlot {
  model?: string | null;
  backup_model?: string | null;
}

export const COMPANION_SLOT_NAMES = [
  "companion",
  "summary",
  "subagent",
  "classifier",
  "oracle_read",
  "oracle",
  "secretary",
] as const;

export type CompanionSlotName = (typeof COMPANION_SLOT_NAMES)[number];

/** Non-secret companion preferences from GET /models/v1/me/companion (#10101, #13161, #13449). */
export interface CompanionProfile {
  flow_mode?: "mediated" | "classic";
  model?: string | null;
  slots?: Partial<Record<CompanionSlotName, CompanionModelSlot>>;
  defaults?: Partial<Record<CompanionSlotName, CompanionModelSlot>>;
}

const nullableStr = (v: unknown): string | null | undefined =>
  v === null ? null : typeof v === "string" && v.trim() ? v.trim() : undefined;

function slotOf(v: unknown): CompanionModelSlot | undefined {
  const x = rowOf(v);
  if (!x) return undefined;
  const model = nullableStr(x.model);
  const backup = nullableStr(x.backup_model);
  if (model === undefined && backup === undefined) return undefined;
  return {
    ...(model !== undefined ? { model } : {}),
    ...(backup !== undefined ? { backup_model: backup } : {}),
  };
}

/** An empty map stays a map: absent slots mean a former server, whose root model stands in (#14604). */
function slotMapOf(
  raw: unknown,
): Partial<Record<CompanionSlotName, CompanionModelSlot>> | undefined {
  const map = rowOf(raw);
  if (!map) return undefined;
  const parsed: Partial<Record<CompanionSlotName, CompanionModelSlot>> = {};
  for (const key of COMPANION_SLOT_NAMES) {
    const s = slotOf(map[key]);
    if (s) parsed[key] = s;
  }
  return parsed;
}

export function companionProfileOf(v: unknown): CompanionProfile | null {
  const x = rowOf(v);
  if (!x || Array.isArray(x.choices)) return null;
  const inner = rowOf(x.companion) ?? rowOf(x.data) ?? x;
  const fm = str(inner.flow_mode);
  const rootModel = nullableStr(inner.model);
  const slots = slotMapOf(inner.slots);
  const defaults = slotMapOf(inner.defaults);
  return {
    ...(fm === "mediated" || fm === "classic" ? { flow_mode: fm } : {}),
    ...(rootModel !== undefined ? { model: rootModel } : {}),
    ...(slots ? { slots } : {}),
    ...(defaults ? { defaults } : {}),
  };
}
/** GET /models/v1/me/companion — read the caller's companion flow_mode preference. */
export function myCompanion(base: string, init: Init): Promise<Answer<CompanionProfile | null>> {
  return read(`${areaRoot(base, "models")}/me/companion`, "GET", init, companionProfileOf);
}
/** GET /models/v1/models — list inference models available to the caller's token. */
export function listModels(base: string, init: Init): Promise<Answer<ModelsList | null>> {
  return read(`${areaRoot(base, "models")}/models`, "GET", init, modelsListOf);
}

/** POST /models/v1/chat/completions — run one non-streaming OpenAI-compatible chat completion. */
export function completeChat(
  base: string,
  body: ChatRequest,
  init: Init,
): Promise<Answer<ChatCompletion | null>> {
  return read(`${areaRoot(base, "models")}/chat/completions`, "POST", init, chatCompletionOf, body);
}
