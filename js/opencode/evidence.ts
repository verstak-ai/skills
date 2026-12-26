// The plugin sees only the messages of the session about to run (#15094, graph @nks/nks-dev).
import { turnEvidence, validId } from "../shared/oracle-evidence.ts";
import { checkpoint } from "./hook-context.ts";
type Message = { role: unknown; id?: unknown; content?: unknown };
type Part = {
  type?: string;
  name?: string;
  id?: string;
  result?: { metadata?: { exit?: unknown } };
};
export function openCodeEvents(session: string, messages: readonly Message[]) {
  let t: ReturnType<typeof turnEvidence> | undefined;
  for (const m of messages) {
    if (m.role === "user") {
      t = validId(m.id) && !checkpoint(m) ? turnEvidence("opencode", session, m.id) : undefined;
      t?.word("unknown");
    }
    if (!t || !Array.isArray(m.content)) continue;
    for (const p of m.content as Part[]) {
      if (m.role === "assistant" && p?.type === "text") t.word("agent");
      if (m.role === "assistant" && p?.type === "tool-call") t.request(p.id, p.name);
      if (m.role === "tool" && p?.type === "tool-result") t.result(p.id, p.result?.metadata?.exit);
    }
  }
  return t?.snapshot();
}
