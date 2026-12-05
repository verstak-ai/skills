// The session's tool groups, named by the client on initialize (graph @nks/nks-dev, nodes #12111,
// #12113): a satellite seat always opens with graph and case only; a root session names none — all
// groups. The server refuses only a set without graph or with an unknown group, and an older
// server ignores the header — so a refusal is never answered by an initialize without it, which
// would hand a satellite all groups: it goes to the agent loudly.
import { CFG } from "./config.ts";
import { UpstreamError } from "./errors.ts";
import { log } from "./streams.ts";
import { type JsonRpcMessage } from "./types.ts";

export const CAPABILITIES_HEADER = "x-capabilities";
export const SATELLITE_CAPABILITIES = "graph,case";

type Heard = (m: JsonRpcMessage) => void;
type PostOnce = (msg: JsonRpcMessage, heard: Heard, caps: string | null) => Promise<void>;

/** Whether this session's MCP tools include the settings group (the realm tool among them). */
export const hasSettings = (): boolean => !CFG.satellite;

const refusedWord = (why: string): string =>
  `the server refused the satellite's capability set ${SATELLITE_CAPABILITIES} on initialize: ${why}`;

/**
 * One message under the session's capabilities: a satellite's initialize carries the header, and
 * its refusal (a JSON-RPC error or a 4xx) comes back naming the refused set — never a retry.
 */
export async function withCapabilities(
  msg: JsonRpcMessage,
  heard: Heard,
  once: PostOnce,
): Promise<void> {
  if (msg?.method !== "initialize" || !CFG.satellite) return once(msg, heard, null);
  const named = (m: JsonRpcMessage): void => {
    if (m.id !== msg.id || !m.error) return heard(m);
    const message = refusedWord(String(m.error.message ?? JSON.stringify(m.error)));
    log(message);
    heard({ ...m, error: { ...m.error, message } });
  };
  try {
    await once(msg, named, SATELLITE_CAPABILITIES);
  } catch (e) {
    if (!(e instanceof UpstreamError) || e.kind !== "http" || e.outcome !== UpstreamError.NOT_SENT)
      throw e;
    const message = refusedWord(e.message);
    log(message);
    throw new UpstreamError(message, e.kind, e.presented, e.outcome, false);
  }
}
