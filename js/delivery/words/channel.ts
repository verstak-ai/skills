// The live channel's holder (CHANNEL): dead-token advice, a hung connection, rollout.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";
import { FRAME_TEXT } from "./frame-text.ts";

export interface ChannelWords {
  deadTokenAdvice: (code: number) => string;
  binaryFrame: () => string;
  hung: (silent: number, ping: number) => string;
  rollout: () => string;
  /** holder — the daemon session already holding this seat's channel. */
  twice: (holder: string) => string;
}

export const CHANNEL: Readonly<Record<Lang, ChannelWords>> = {
  en: {
    deadTokenAdvice: (code) =>
      code === 4002
        ? `close 4002 — the seat went out after idling; to return it — ${tool("stand")} with the same name`
        : `close ${code} — the token is dead, call connect`,
    binaryFrame: () => "[binary frame]",
    hung: (silent, ping) =>
      `the connection has been silent for ${silent} s with a ping every ${ping} s — hung without closing; reopening at the same address. Frames that arrived during the silence may be lost — check the cases: ${FRAME_TEXT.en.myCases()}; a direct word — ask for it again`,
    rollout: () => "the service is not answering — a rollout is under way, keeping the same token",
    twice: (holder) =>
      `this seat's channel is already held by session ${holder} of this daemon — the second subscription was not sent, the frames stay with that session; this session has lost the seat (4000)`,
  },
};
