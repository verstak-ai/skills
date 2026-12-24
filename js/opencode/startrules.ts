// The start's rules stay with an OpenCode session for its whole work (graph @nks/nks-dev, nodes
// #14574, #14597). A system block lives for one request and the history does not hold it, so the
// plugin keeps the rules and lays them into every request: taken from the word that brought them (a
// child's launch, a compaction), else asked of the session's bridge once — a plugin loaded anew too.
import { AGENT_RECORDS, LANGS } from "../delivery/index.ts";
import { sliceIn } from "../shared/mindslice.ts";

interface Req {
  system: { text?: string }[];
  messages?: unknown;
}

const upTo = (word: string, end: string): string => word.slice(0, word.indexOf(end));
const HEADS = LANGS.map((l) => upTo(AGENT_RECORDS[l].head("start", 0), "("));
const UNREAD = LANGS.map((l) => upTo(AGENT_RECORDS[l].unread("", false), ":"));
const startsWithAny = (text: string, all: readonly string[]) => all.some((x) => text.startsWith(x));

/** The rules in a word, without what was said of the unread: the bridge gives that later itself. */
function rulesIn(text: string): string | null {
  const block = sliceIn(text);
  if (!block || !startsWithAny(block, HEADS)) return null;
  const parts = block.split("\n\n").filter((p) => !startsWithAny(p, UNREAD));
  return parts.join("\n\n");
}

export function createStartRules(
  /** The session has a seat of its own. */
  seated: (session: string) => boolean,
  ended: (session: string) => boolean,
  read: (session: string) => Promise<string> | null,
) {
  const held = new Map<string, string>();
  const asked = new Set<string>();
  /** Ended, gone or compacted: what is laid next is read anew. */
  const forget = (session: string): void => {
    held.delete(session);
    asked.delete(session);
  };
  return {
    forget,
    /** The last touch on a request to the model. */
    async lay(session: string, req: Req): Promise<void> {
      if (ended(session)) return forget(session);
      const brought = req.system.map((p) => rulesIn(p.text ?? "")).find(Boolean);
      if (brought) return void held.set(session, brought);
      const kept = held.get(session);
      if (kept) return void req.system.push({ type: "text", text: kept } as Req["system"][number]);
      if (asked.has(session) || !seated(session)) return;
      asked.add(session);
      // The agent took the seat itself: the rules stand in that tool's answer.
      const past = JSON.stringify(req.messages ?? []);
      if (HEADS.some((h) => past.includes(h))) return;
      const text = await read(session);
      if (!text) return;
      const rules = rulesIn(text);
      if (rules) held.set(session, rules);
      req.system.push({ type: "text", text } as Req["system"][number]);
    },
  };
}
