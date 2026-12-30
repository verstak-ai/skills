// Stopping an agent by taking its seat off (graph @nks/nks-dev, nodes #7439, #7440, #7493):
// an agent and its seat share one life — a seat taken off ends the agent; someone else's
// close 4001 or a standing_ended frame is a stop, not a dead token. The name stays free:
// taking it again is an explicit call.
import type { Lang } from "../lang.ts";

/**
 * Who took the seat off — by the close reason (`revoked:person`, `revoked:self`, `revoked:silent` —
 * the platform, for silence after the liveness wake-up), or unknown.
 */
export type StopWho = "person" | "self" | "silent" | "other";

export interface StopWords {
  /** The agent's word, one on every path: a close, a frame, a bridge move meeting the removal. */
  stopped: (name: string, who: StopWho) => string;
  /**
   * To the human: the order journal on disk did not take an entry (`outcome` — false: the order
   * before the act, true — its outcome); the stop is executed anyway, the outcome goes once, unrepeated.
   */
  orderJournalRefused: (order: string, outcome: boolean) => string;
  /** To the human: outcomes of an earlier build's orders went undelivered; n — how many, no numbers named (#8930). */
  orderOfEarlierBuild: (n: number) => string;
}

const WHO_EN: Record<StopWho, string> = {
  person: "by the human",
  self: "by a session of the same account",
  silent: "by the platform: no action of yours after the liveness wake-up",
  other: "by the owner or another session",
};

export const STOP: Readonly<Record<Lang, StopWords>> = {
  en: {
    stopped: (name, who) =>
      `the seat ${name} was taken off (${WHO_EN[who]}) — you are stopped: end the work, do not take the seat`,
    orderJournalRefused: (order, outcome) =>
      `stop order ${order}: the journal on disk did not take the ${outcome ? "outcome" : "order"} — ` +
      `the stop is executed all the same, ${outcome ? "the outcome" : "the outcome without accepted"} ` +
      `is sent once, not repeated after a bridge restart; check the grant directory (orders/)`,
    orderOfEarlierBuild: (n) =>
      `the outcome of a stop order taken by the bridge's earlier build was not delivered to the server (orders — ${n}): ` +
      `the server takes no former numbers, it is not repeated; an order still open there comes again under its new number`,
  },
};
