// The missed-hints block in an OpenCode prompt (graph @nks/nks-dev, node #6751; review of case
// №973, rounds 5–7): the block closes only a prompt that opens a turn — a queued one (a case pile,
// a tact) opens a new turn after the running one and carries it; only a prompt steered into a busy
// turn (#5048) goes without it, and the debt stays open — the next wake or the next tool reply.
// The prompt's admission to the session's queue is not its display: the block is acked to the
// session's bridge (local only, the method `shown`) when OpenCode delivers that inbox item into a
// turn (session.inbox.delivered); a cancelled item, or a prompt with no item id, acks nothing.
import { method } from "../delivery/index.ts";
import { type Bridge } from "../shared/bridge-client.ts";
import { sealOf, withoutHintBlock } from "../shared/hints.ts";

export interface Wake {
  /** The prompt's text: with the block only where it opens a turn. */
  text: string;
  /** The seal of the block it carries; null — none. */
  seal: string | null;
}

/** `joins` — the prompt is steered into the session's running turn. */
export function wakeText(text: string, joins: boolean): Wake {
  const seal = sealOf(text);
  if (!seal) return { text, seal: null };
  if (joins) return { text: withoutHintBlock(text).trimEnd(), seal: null };
  return { text, seal };
}

/** Items laid or taken before the prompt's answer kept per channel, the oldest going past it. */
const KEEP = 200;

export interface WakeAcks {
  /** The prompt's answer named its inbox item: its block is acked once the item is delivered. */
  laid(session: string, inbox: string | null, seal: string | null): void;
  /** OpenCode delivered the item into a turn, or cancelled it. */
  taken(session: string, inbox: string, cancelled: boolean): void;
}

export function createWakeAcks(bridgeOf: (session: string) => Bridge | null | undefined): WakeAcks {
  const laid = new Map<string, string>(); // session + item → the seal, answered and not taken yet
  const early = new Map<string, boolean>(); // taken before the answer: delivered (true) or cancelled
  const put = <T>(m: Map<string, T>, k: string, v: T): void => {
    m.set(k, v);
    for (const old of m.keys()) if (m.size > KEEP) m.delete(old);
  };
  const ack = (session: string, seal: string): void =>
    void bridgeOf(session)
      ?.request(method("shown"), { seal }, { timeoutMs: 5_000, service: true })
      .catch(() => {});
  return {
    laid(session, inbox, seal) {
      if (!inbox || !seal) return; // its delivery is not seen: never acked — the reply carries it
      const k = `${session}\n${inbox}`;
      const delivered = early.get(k);
      if (delivered === undefined) return put(laid, k, seal);
      early.delete(k);
      if (delivered) ack(session, seal);
    },
    taken(session, inbox, cancelled) {
      const k = `${session}\n${inbox}`;
      const seal = laid.get(k);
      if (seal === undefined) return put(early, k, !cancelled);
      laid.delete(k);
      if (!cancelled) ack(session, seal);
    },
  };
}
