// Entry parser for Antigravity's transcript_full.jsonl (graph @nks/nks-dev, node #11537).
// Extracts cumulative token usage (with by_model) and standing keys strictly from DONE tool-result
// steps answering this conversation's own stand tool calls — never from errors, later steps, or prose.
import { TOOL_PREFIX } from "../delivery/protocol.ts";

export interface AgyTokenKinds {
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
}

export interface PendingStand {
  step: number;
  id?: string;
}

export interface StandingRef {
  id: string;
  gen: string;
}

export interface PendingCommand {
  step: number;
  id?: string;
  command: string;
}

export interface CompletedShellCall {
  command: string;
  output: string;
  exit?: number | null;
}

export interface AgyTranscriptState {
  offset: number;
  totals: AgyTokenKinds;
  by_model: Record<string, AgyTokenKinds>;
  last_model: string;
  last_context: number | null;
  /** Seat life standing_id + holder_gen pairs from this conversation's own stand answers, newest first. */
  standing_refs: StandingRef[];
  /** Exact tool-result step indices awaiting this conversation's own stand calls. */
  pending_stand: PendingStand[];
  /** Exact tool-result step indices awaiting run_command results. */
  pending_cmd?: PendingCommand[];
  /** Completed run_command calls buffered when PreInvocation/Stop advanced past them before PostInvocation. */
  queued_cmds?: CompletedShellCall[];
  /** Monotonic count of CHECKPOINT compaction entries observed in this transcript (#12141). */
  checkpoints?: number;
  /** True when the latest model/checkpoint event in the transcript was a CHECKPOINT with no PLANNER_RESPONSE after it. */
  compacted_pending?: boolean;
  /** Checkpoint index already announced on PreInvocation so subsequent model calls in the turn stay silent. */
  notified_checkpoint?: number;
}

const STAND_TOOL = `${TOOL_PREFIX}stand`;
const STAND_LINE_RE = new RegExp(
  `^\\[${STAND_TOOL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\] `,
  "m",
);
const STANDING_REF_RE =
  /^standing:\s*(r[1-9]\d*\/s[1-9]\d*)\s+hook_generation:\s*([0-9a-f]{16})\s*$/m;
const MAX_STANDING_REFS = 8;
const MAX_PENDING_STEPS = 16;

const zero = (): AgyTokenKinds => ({ input: 0, output: 0, cache_read: 0, cache_write: 0 });
const num = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;

export function emptyTranscriptState(): AgyTranscriptState {
  return {
    offset: 0,
    totals: zero(),
    by_model: {},
    last_model: "",
    last_context: null,
    standing_refs: [],
    pending_stand: [],
    pending_cmd: [],
  };
}

function standCallOf(call: unknown): { id?: string } | null {
  if (!call || typeof call !== "object") return null;
  const c = call as { id?: unknown; name?: unknown; args?: { ToolName?: unknown } };
  const ok =
    c.name === STAND_TOOL || (c.name === "call_mcp_tool" && c.args?.ToolName === STAND_TOOL);
  if (!ok) return null;
  return typeof c.id === "string" && c.id ? { id: c.id } : {};
}

function addTokens(
  dst: AgyTokenKinds,
  input: number,
  output: number,
  cr: number,
  cw: number,
): void {
  dst.input += input;
  dst.output += output;
  dst.cache_read += cr;
  dst.cache_write += cw;
}

function recordStandingRef(state: AgyTranscriptState, id: string, gen: string): void {
  const cleanId = id.trim();
  const cleanGen = gen.trim();
  if (!cleanId || !cleanGen) return;
  const rest = state.standing_refs.filter((r) => !(r.id === cleanId && r.gen === cleanGen));
  state.standing_refs = [{ id: cleanId, gen: cleanGen }, ...rest].slice(0, MAX_STANDING_REFS);
}

function commandCallOf(call: unknown): { id?: string; command: string } | null {
  if (!call || typeof call !== "object") return null;
  const c = call as { id?: unknown; name?: unknown; args?: { CommandLine?: unknown } };
  if (c.name !== "run_command") return null;
  let raw = c.args?.CommandLine;
  if (typeof raw !== "string" || !raw.trim()) return null;
  if (raw.startsWith('"') && raw.endsWith('"')) {
    try {
      raw = String(JSON.parse(raw));
    } catch {}
  }
  return {
    command: String(raw),
    ...(typeof c.id === "string" && c.id ? { id: c.id } : {}),
  };
}

export function applyTranscriptEntry(
  state: AgyTranscriptState,
  entry: Record<string, unknown>,
  completedCmds?: CompletedShellCall[],
): void {
  const type = entry.type;
  const stepIdx = typeof entry.step_index === "number" ? entry.step_index : -1;

  if (type === "PLANNER_RESPONSE" || type === "CHECKPOINT") {
    const hasIn = typeof entry.input_tokens === "number" && Number.isFinite(entry.input_tokens);
    const hasCr =
      typeof entry.cache_read_tokens === "number" && Number.isFinite(entry.cache_read_tokens);
    const input = num(entry.input_tokens);
    const output = num(entry.output_tokens);
    const cacheRead = num(entry.cache_read_tokens);
    const cacheWrite = num(entry.cache_write_tokens ?? entry.cache_creation_tokens);
    const model = typeof entry.model === "string" ? entry.model.trim() : "";
    if (input || output || cacheRead || cacheWrite) {
      addTokens(state.totals, input, output, cacheRead, cacheWrite);
      if (model)
        addTokens((state.by_model[model] ??= zero()), input, output, cacheRead, cacheWrite);
    }
    if (type === "CHECKPOINT") {
      state.checkpoints = (state.checkpoints ?? 0) + 1;
      state.compacted_pending = true;
    } else if (type === "PLANNER_RESPONSE") {
      state.compacted_pending = false;
      if (model) state.last_model = model;
      if (hasIn || hasCr) state.last_context = input + cacheRead;
      const calls = Array.isArray(entry.tool_calls) ? entry.tool_calls : [];
      if (stepIdx >= 0 && calls.length) {
        for (let k = 0; k < calls.length; k++) {
          const hit = standCallOf(calls[k]);
          if (hit) state.pending_stand.push({ step: stepIdx + 1 + k, ...hit });
          const cmd = commandCallOf(calls[k]);
          if (cmd) (state.pending_cmd ??= []).push({ step: stepIdx + 1 + k, ...cmd });
        }
        if (state.pending_stand.length > MAX_PENDING_STEPS) {
          state.pending_stand = state.pending_stand.slice(-MAX_PENDING_STEPS);
        }
        if (state.pending_cmd && state.pending_cmd.length > MAX_PENDING_STEPS) {
          state.pending_cmd = state.pending_cmd.slice(-MAX_PENDING_STEPS);
        }
      }
    }
    return;
  }

  if (stepIdx >= 0 && state.pending_cmd?.length) {
    const cmdHit = state.pending_cmd.find((p) => p.step === stepIdx);
    state.pending_cmd = state.pending_cmd.filter((p) => p.step > stepIdx);
    const cmdResId = typeof entry.tool_call_id === "string" ? entry.tool_call_id : undefined;
    if (
      cmdHit &&
      (!cmdHit.id || !cmdResId || cmdHit.id === cmdResId) &&
      type === "GENERIC" &&
      entry.status === "DONE" &&
      typeof entry.content === "string"
    ) {
      const exitMatch = /Command exited with code (-?\d+)/.exec(entry.content);
      const outIdx = entry.content.indexOf("Command output:\n");
      const output =
        outIdx >= 0 ? entry.content.slice(outIdx + "Command output:\n".length) : entry.content;
      const sink = completedCmds ?? (state.queued_cmds ??= []);
      sink.push({
        command: cmdHit.command,
        output,
        exit: exitMatch ? Number(exitMatch[1]) : entry.error ? 1 : 0,
      });
      if (!completedCmds && sink.length > MAX_PENDING_STEPS) {
        state.queued_cmds = sink.slice(-MAX_PENDING_STEPS);
      }
    }
  }

  if (stepIdx < 0 || !state.pending_stand.length) return;
  // Exact step match only; any entry at or past expected consumes it (failed or skipped stand
  // never falls through to a following read_file or other tool result).
  const matched = state.pending_stand.find((p) => p.step === stepIdx);
  state.pending_stand = state.pending_stand.filter((p) => p.step > stepIdx);
  if (!matched || type !== "GENERIC" || entry.status !== "DONE" || entry.error) return;
  const resultId = typeof entry.tool_call_id === "string" ? entry.tool_call_id : undefined;
  if (matched.id && resultId && matched.id !== resultId) return;
  if (typeof entry.content !== "string" || !STAND_LINE_RE.test(entry.content)) return;
  const m = STANDING_REF_RE.exec(entry.content);
  if (m?.[1] && m[2]) recordStandingRef(state, m[1], m[2]);
}

/** Convert accumulated transcript state into the bridge's usage snapshot params (#6401). */
export function usageParamsOf(
  state: AgyTranscriptState,
  fallbackModel?: string,
): Record<string, unknown> | null {
  const s = state.totals;
  const spent = s.input + s.output + s.cache_write;
  const hasAnyTokens = spent > 0 || s.cache_read > 0;
  const fb = fallbackModel?.trim() ?? "";
  const model = state.last_model || (fb && fb !== "auto" ? fb : "");
  if (!hasAnyTokens && state.last_context === null && !model) return null;
  const out: Record<string, unknown> = {};
  if (hasAnyTokens) {
    out.tokens = spent;
    out.input = s.input;
    out.output = s.output;
    out.cache_read = s.cache_read;
    out.cache_write = s.cache_write;
  }
  if (model) out.model = model;
  if (state.last_context !== null) out.context = state.last_context;
  if (Object.keys(state.by_model).length) out.by_model = state.by_model;
  return out;
}
