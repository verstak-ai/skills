// A mediator's refusal text comes from the server as is and may name tools this session's profile
// hides (graph @nks/nks-dev, node #14618): the bridge knows what is open here, so it says so.
import { ORACLE_WORDS, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { downstreamCapabilityAllows } from "./capabilities.ts";
import { toolSet, visibleCapabilitySummary } from "./narrow.ts";
import { type JsonRpcMessage } from "./types.ts";

const TOOL_NAME = new RegExp(`\\b${tool("")}[a-z]+(?:_[a-z]+)*`, "g");

/** The tools a text names that this session does not show, in order of mention. */
export function hiddenToolsIn(text: string): string[] {
  const set = toolSet();
  return [...new Set(text.match(TOOL_NAME) ?? [])].filter(
    (name) => !downstreamCapabilityAllows(name) || (set !== null && !set.has(name)),
  );
}

/** A refusal naming hidden tools gets a closing note: which are closed and what is open. */
export function withHiddenToolsNote(reply: JsonRpcMessage): JsonRpcMessage {
  const result = reply.result as { isError?: boolean; content?: { text?: string }[] } | undefined;
  if (!result?.isError || !Array.isArray(result.content)) return reply;
  const hidden = hiddenToolsIn(result.content.map((c) => String(c?.text ?? "")).join("\n"));
  if (!hidden.length) return reply;
  const set = toolSet();
  const open = set
    ? [...set].filter(downstreamCapabilityAllows).sort().join(", ")
    : visibleCapabilitySummary();
  const text = words(ORACLE_WORDS).hiddenToolsNote(hidden.join(", "), open);
  return { ...reply, result: { ...result, content: [...result.content, { type: "text", text }] } };
}
