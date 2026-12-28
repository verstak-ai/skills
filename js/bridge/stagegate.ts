// The rules of a stage before its first call (graph @nks/nks-dev, nodes #14597, #14600). The bridge
// itself tells two stages — a word to a human and the leave from the last case; the rest are told by
// the harness's half (localStage) or its hooks (stagehook.ts). The first call of a stage is not
// made: its answer carries the records not given yet and asks to repeat; the repeat goes. An edit is
// not stopped, but for a rule no word holds: its records come with the first edit's answer. What did not fit an answer rides the
// next ones. A slow or silent graph never holds a call.
import { AGENT_RECORDS, method, tool } from "../delivery/index.ts";
import type { Stage } from "../delivery/stages.ts";
import { WORD_BYTES } from "../shared/agentfeed.ts";
import { words } from "../shared/lang.ts";
import { SERVICE_ID } from "../shared/serviceid.ts";
import { BRIDGE_STAGES } from "../shared/stagecan.ts";
import { stagesOfCall } from "../shared/stagejudge.ts";
import { isNarrowOracle } from "./capabilities.ts";
import { joinedCases } from "./caseexit.ts";
import { goesToHuman } from "./humanrole.ts";
import { countOf, forgetStages, handCount, S, takeCount } from "./stagecount.ts";
import { startLines } from "./stagestart.ts";
import { inBoundFolder, recheck, wordOf } from "./stageword.ts";
import type { JsonRpcMessage } from "./types.ts";

/** An answer with the word stays under OpenCode's 30 KB. */
const ANSWER_BYTES = 28_000;
/** The records that wait ride an answer without holding it long. */
const RIDE_MS = 1500;

/** The stage a harness's call through the bridge opens, if any. */
function stageOf(msg: JsonRpcMessage): Stage | null {
  if (msg.method !== "tools/call" || msg.id == null || isNarrowOracle()) return null;
  if (typeof msg.id === "string" && msg.id.startsWith(SERVICE_ID)) return null;
  const name = String(msg.params?.name ?? "");
  const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
  if (name === tool("case") && args.action === "leave") {
    const no = (room: unknown): string => String(room).replace(/^[#№]\s*/, "");
    // Cases this bridge has not seen joined (a daemon changed) are unknown: the leave counts as last.
    return joinedCases().some((c) => no(c.room) !== no(args.room)) ? null : "finish";
  }
  return stagesOfCall(name, args, null).find((s) => BRIDGE_STAGES.includes(s)) ?? null;
}

/** The answer in place of the first call of a stage; null — the call goes. */
export async function haltForStage(msg: JsonRpcMessage): Promise<JsonRpcMessage | null> {
  const stage = stageOf(msg);
  if (!stage || !inBoundFolder()) return null;
  // Told by the addressee: a card or a word to an agent opens no stage (#14835).
  if (stage === "human" && !(await goesToHuman(msg.params?.arguments ?? {}))) return null;
  if (S.halted.has(stage)) return (recheck(stage), null);
  const { word } = await wordOf({ stage });
  if (!word) return null;
  S.halted.add(stage);
  const text = `${word.text}\n\n${words(AGENT_RECORDS).halted()}`;
  return {
    jsonrpc: "2.0",
    id: msg.id,
    result: { isError: true, content: [{ type: "text", text }] },
  };
}

/** A tool call of the harness that does not go through the bridge: what it is and where. */
export interface StageCall {
  tool: string;
  input?: Record<string, unknown>;
  cwd?: string | null;
  /** A child session of the harness without a bridge of its own: its count is its own (#14819). */
  child?: string | null;
  /** The harness asks before the call runs, or tells after it has. */
  phase: "before" | "after";
  waitMs?: number;
  /** The longest word this harness lays whole; none — the bridge's own. */
  limit?: number;
}
export interface StageAnswer {
  text: string;
  /** The call is not to be made. */
  halt: boolean;
}

/** The word for such a call; null — nothing to say, the call goes. */
export async function stageOfHarness(c: StageCall): Promise<StageAnswer | null> {
  // The bridge's own tools are told on their way through it (haltForStage).
  const opened = stagesOfCall(c.tool, c.input, c.cwd ?? null).filter(
    (s) => !BRIDGE_STAGES.includes(s),
  );
  const W = words(AGENT_RECORDS);
  const { child } = c;
  const { halted } = countOf(child);
  for (const stage of opened) {
    // An edit is told after; only a rule too long for any word stops it: it is read at its node.
    if (stage === "edit" && c.phase === "before") {
      const { word } = await wordOf({
        stage,
        cwd: c.cwd,
        child,
        waitMs: c.waitMs,
        limit: c.limit,
        longOnly: true,
      });
      if (!word) continue;
      return { text: `${word.text}\n\n${W.halted()}`, halt: true };
    }
    const halt = c.phase === "before";
    // No answer of the bridge reaches a child for the rest to ride: its stage stops while it has some.
    if (halt && !child && halted.has(stage)) {
      recheck(stage, c.cwd);
      continue;
    }
    // Told after, a stage goes on giving what is left with each of its calls: nothing is stopped.
    const { word } = await wordOf({
      stage,
      cwd: c.cwd,
      child,
      waitMs: c.waitMs,
      limit: c.limit,
      stops: halt,
    });
    if (!word) continue;
    halted.add(stage);
    const tail = halt ? W.halted() : stage === "edit" ? W.after() : W.late();
    return { text: `${word.text}\n\n${tail}`, halt };
  }
  return null;
}

/** The `stage` method — the plugin's and the extension's question about a call of theirs. */
export function localStage(msg: JsonRpcMessage): Promise<JsonRpcMessage> | null {
  if (msg.method !== method("stage")) return null;
  const p = (msg.params ?? {}) as Partial<Omit<StageCall, "phase">> & {
    phase?: unknown;
    limit?: unknown;
    whole?: unknown;
  };
  const cwd = typeof p.cwd === "string" ? p.cwd : null;
  const child = typeof p.child === "string" && p.child ? p.child : null;
  const answer = (got: object | null): JsonRpcMessage => ({
    jsonrpc: "2.0",
    id: msg.id,
    result: got ?? {},
  });
  // The count of a session: begun anew, or carried with a child to its own bridge (stagecount.ts).
  if (p.phase === "forget") return (forgetStages(child), Promise.resolve(answer(null)));
  if (p.phase === "hand") return Promise.resolve(answer(child ? handCount(child) : null));
  if (p.phase === "take") return (takeCount(msg.params ?? {}), Promise.resolve(answer(null)));
  // The start's word into a system block: its size is the asker's to name. Always with a text, if
  // empty: a bridge that does not know the question answers without one (mindslice.ts).
  if (p.phase === "start") {
    if (cwd && !child) S.folder = cwd;
    return startLines({
      cwd,
      child,
      whole: p.whole === true,
      ...(typeof p.limit === "number" ? { limit: p.limit } : {}),
    })
      .catch(() => [])
      .then((lines) => answer({ text: lines.join("\n\n") }));
  }
  const call: StageCall = {
    tool: String(p.tool ?? ""),
    input: p.input && typeof p.input === "object" ? p.input : {},
    cwd,
    child,
    phase: p.phase === "after" ? "after" : "before",
  };
  return stageOfHarness(call)
    .catch(() => null)
    .then(answer);
}

/** A narrow session's first oracle answer brings the start before any seat (#13150), once. */
export function startWithOracle(): void {
  if (!isNarrowOracle() || S.started || S.oracled) return;
  S.oracled = true;
  S.waiting.set("start", null);
}

/** The waiting records ride a harness call's answer, where it leaves room for them. */
export async function withWaiting(
  msg: JsonRpcMessage,
  reply: JsonRpcMessage,
  cwd?: string | null,
): Promise<JsonRpcMessage> {
  const [stage, asked] = S.waiting.entries().next().value ?? [];
  const content = reply.result?.content as { type: string; text?: string }[] | undefined;
  if (!stage || !Array.isArray(content) || msg.method !== "tools/call") return reply;
  if (typeof msg.id === "string" && msg.id.startsWith(SERVICE_ID)) return reply;
  const taken = content.reduce((n, c) => n + Buffer.byteLength(c.text ?? "", "utf8"), 0);
  // Only an answer short enough for a whole word beside it: a record is never cut by the harness.
  if (taken + WORD_BYTES > ANSWER_BYTES) return reply;
  const { word } = await wordOf({
    stage,
    cwd: cwd ?? asked,
    ...(S.started ? { waitMs: RIDE_MS } : {}),
  });
  if (word) content.push({ type: "text", text: word.text });
  return reply;
}
