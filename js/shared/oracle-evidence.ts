// Adapter-owned, bounded evidence. No transcript text is quoted without an independent
// subject boundary (graph @nks/nks-dev, #15094, #15092).
export type Adapter = "pi" | "claude" | "codex" | "opencode" | "agy";
type Origin = "human" | "agent" | "automation" | "unknown" | "relayed";
type Word = { kind: "word"; origin: Origin; text: string; truncated: true; ref: string };
type Exec = {
  kind: "exec";
  call_id: string;
  tool: string;
  ref: string;
  status: "requested" | "failed" | "unknown" | "succeeded";
  exit_code?: number;
};
type Event = Word | Exec;
type Coverage = "partial" | "unavailable";
export interface Evidence {
  session: string;
  turn: string;
  adapter: Adapter;
  coverage: { word: Coverage; exec: Coverage };
  events: Event[];
}
export function validId(id: unknown): id is string {
  return typeof id === "string" && /^[a-zA-Z0-9._:-]{1,256}$/.test(id);
}
export function turnEvidence(adapter: Adapter, session: string, turn: string) {
  const events: Event[] = [];
  const calls = new Map<string, Exec>();
  let seq = 0;
  return {
    word(origin: Origin) {
      events.push({ kind: "word", ref: String(++seq), origin, text: "", truncated: true });
    },
    request(id: unknown, name: unknown) {
      if (
        !validId(id) ||
        typeof name !== "string" ||
        !/^(?:bash|Bash|sh|shell|exec_command|run_command|shell_command|terminal)$/.test(name)
      )
        return;
      const prev = calls.get(id);
      if (prev) {
        prev.status = "unknown";
        delete prev.exit_code;
        return;
      }
      const e: Exec = {
        kind: "exec",
        ref: String(++seq),
        call_id: id,
        tool: name,
        status: "requested",
      };
      calls.set(id, e);
      events.push(e);
    },
    result(id: unknown, code: unknown, failed?: unknown) {
      if (!validId(id)) return;
      const e = calls.get(id);
      if (!e || e.status !== "requested") return;
      if (typeof code === "number" && Number.isSafeInteger(code)) e.exit_code = code;
      e.status =
        failed === true || (e.exit_code !== undefined && e.exit_code !== 0)
          ? "failed"
          : e.exit_code === 0 || failed === false
            ? "succeeded"
            : "unknown";
      events.splice(events.indexOf(e), 1);
      events.push(e);
    },
    snapshot(): Evidence | undefined {
      if (!validId(turn) || !validId(session)) return;
      const word = [...events].reverse().find((e) => e.kind === "word");
      const exec = [...events].reverse().find((e) => e.kind === "exec" && e.status !== "requested");
      const recent = new Set(events.slice(-16));
      for (const keep of [word, exec]) {
        if (!keep || recent.has(keep)) continue;
        const drop = [...recent].find((e) => e !== word && e !== exec);
        if (drop) recent.delete(drop);
        recent.add(keep);
      }
      return {
        adapter,
        session,
        turn,
        coverage: {
          word: word ? "partial" : "unavailable",
          exec: calls.size ? "partial" : "unavailable",
        },
        events: events.filter((e) => recent.has(e)).map((e) => ({ ...e })),
      };
    },
  };
}
