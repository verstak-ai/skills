// Read only events bound to the named turn (#15094, graph @nks/nks-dev).
import { type Adapter, turnEvidence, validId } from "../shared/oracle-evidence.ts";
type Row = Record<string, unknown>;
function object(v: unknown): Row {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {};
}
function rowsOf(raw: string) {
  const rows: Row[] = [];
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    try {
      rows.push(object(JSON.parse(line)));
    } catch {
      return [];
    }
  }
  return rows;
}

// The active pi leaf comes from sessionManager; the last appended line can be another branch.
function branch(rows: Row[], leaf: unknown) {
  const byId = new Map(rows.filter((r) => validId(r.id)).map((r) => [r.id, r]));
  const out: Row[] = [];
  const seen = new Set();
  while (validId(leaf)) {
    if (seen.has(leaf)) return [];
    seen.add(leaf);
    const r = byId.get(leaf);
    if (!r) break;
    out.push(r);
    leaf = r.parentId;
  }
  return out.reverse();
}

export function parseEvents(adapter: Adapter, session: string, raw: string, leaf?: string) {
  let rows = rowsOf(raw);
  if (!validId(session) || !rows.length) return;
  if (adapter === "pi") {
    if (rows.some((r) => r.type === "session" && r.id !== session)) return;
    rows = branch(rows, leaf);
  }
  let turn: ReturnType<typeof turnEvidence> | undefined;
  for (const r of rows) {
    if (r.isSidechain || r.isMeta || r.isCompactSummary) continue;
    if (adapter === "codex") {
      const p = object(r.payload);
      if (r.type === "session_meta" && p.id !== session) return;
      if (r.type === "turn_context") {
        turn = validId(p.turn_id) ? turnEvidence(adapter, session, p.turn_id) : undefined;
      }
      if (r.type !== "response_item" || !turn) continue;
      if (p.type === "message" && (p.role === "assistant" || p.role === "user"))
        turn.word(p.role === "assistant" ? "agent" : "unknown");
      if (p.type === "function_call") turn.request(p.call_id, p.name);
      if (p.type === "function_call_output") {
        const match =
          typeof p.output === "string"
            ? /^Chunk ID: [\da-f]+\r?\nWall time: [\d.]+ seconds\r?\nProcess exited with code (-?\d+)\r?\n/.exec(
                p.output,
              )
            : null;
        turn.result(p.call_id, match ? Number(match[1]) : p.exit_code);
      }
      continue;
    }
    if (adapter === "agy") {
      if (r.type === "USER_INPUT") {
        turn = Number.isSafeInteger(r.step_index)
          ? turnEvidence(adapter, session, String(r.step_index))
          : undefined;
        turn?.word(r.source === "USER_EXPLICIT" ? "human" : "automation");
      }
      if (r.type === "PLANNER_RESPONSE" && r.source === "MODEL") {
        turn?.word("agent");
        if (Array.isArray(r.tool_calls))
          for (const c of r.tool_calls) turn?.request(object(c).id, object(c).name);
      }
      if (r.type === "GENERIC" && r.status === "DONE") {
        const code =
          typeof r.content === "string"
            ? /^Command exited with code (-?\d+)\b/.exec(r.content)
            : null;
        turn?.result(
          r.tool_call_id,
          code ? Number(code[1]) : undefined,
          r.error ? true : undefined,
        );
      }
      continue;
    }
    if (adapter === "claude" && r.sessionId !== session) return;
    const m = object(r.message);
    const parts = Array.isArray(m.content) ? m.content.map(object) : [];
    if (m.role === "user" && !parts.some((p) => p.type === "tool_result")) {
      const id = adapter === "pi" ? r.id : r.uuid;
      turn = validId(id) ? turnEvidence(adapter, session, id) : undefined;
      turn?.word("unknown");
    }
    if (!turn) continue;
    if (m.role === "assistant") {
      if (typeof m.content === "string" || parts.some((p) => p.type === "text")) turn.word("agent");
      for (const p of parts)
        if (p.type === "tool_use" || p.type === "toolCall") turn.request(p.id, p.name);
    }
    if (m.role === "toolResult") turn.result(m.toolCallId, object(m.details).exitCode, m.isError);
    if (m.role === "user")
      for (const p of parts)
        if (p.type === "tool_result")
          turn.result(p.tool_use_id, object(r.toolUseResult).exitCode, p.is_error);
  }
  return turn?.snapshot();
}
