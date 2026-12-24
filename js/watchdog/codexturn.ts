// A frame as a Codex turn (graph @nks/nks-dev, nodes #14770, #14763): the output of a tool the
// client ran, with no user input — the thread wakes on it, a busy turn takes it after its running
// command, and the feed shows no word of a person. A daemon older than the field would ignore it
// and open an empty turn, so it gets the frame as input, by its own version.
import { LOGGERS, PRODUCT } from "../delivery/index.ts";

/** How long the daemon's initialize answer, which names its version, is waited for. */
export const HELLO_WAIT_MS = 2000;

/** The first version whose turn/start was observed to take toolOutput. */
const SINCE = [0, 180];

/** By the initialize answer: `userAgent` starts with the client's name and the daemon's version. */
export function takesToolOutput(answer: { result?: { userAgent?: unknown } } | null): boolean {
  const agent = answer?.result?.userAgent;
  const v = typeof agent === "string" ? /^[^/\s]+\/(\d+)\.(\d+)\./.exec(agent) : null;
  if (!v) return false;
  const [major, minor] = [Number(v[1]), Number(v[2])];
  return major > SINCE[0] || (major === SINCE[0] && minor >= SINCE[1]);
}

export const frameTurn = (threadId: string, text: string, toolOutput: boolean): object => ({
  threadId,
  turnTrigger: LOGGERS.channel,
  ...(toolOutput
    ? {
        input: [],
        toolOutput: { name: PRODUCT, namespace: null, output: text, kind: "automation" },
      }
    : { input: [{ type: "text", text }] }),
});
