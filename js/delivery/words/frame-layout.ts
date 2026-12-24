// The words of a frame laid out in sections (the core's shared/frame-layout.ts; graph @nks/nks-dev, node #14555).
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

export interface VimarshaFacts {
  seq: number;
  realm: string;
  version: number | null;
  name: string;
  /** true — posed to the role; false — changed. */
  posed: boolean;
}

export interface FrameLayoutWords {
  /** The section of the user's words and of questions awaiting an answer. */
  urgent: () => string;
  /** The section of the system wake-ups: one head for all their fragments (node #14710). */
  platform: () => string;
  /** The section of the rest addressed to the seat. */
  yours: () => string;
  /**
   * The line of the unaddressed: cases — backgroundCase pieces joined by commas; one reading hint per
   * batch, read — in place of the usual one.
   */
  background: (cases: string, read?: string) => string;
  backgroundCase: (label: string, n: number, since: number | null) => string;
  /** The mark of a real cut: how many characters are left out and where to read the case from. */
  cut: (rest: number, since: number | null) => string;
  /** A question the fresh card snapshot no longer holds. */
  askSettled: () => string;
  vimarsha: (v: VimarshaFacts) => string;
}

export const FRAME_LAYOUT: Readonly<Record<Lang, FrameLayoutWords>> = {
  en: {
    urgent: () => "⚡ User / awaits an answer",
    platform: () => "🔔 Platform — wake-up",
    yours: () => "📬 To you in cases",
    background: (cases, read = `${tool("case")}(action="history", room, since)`) =>
      `🔇 background (none to you): ${cases} — to read: ${read}`,
    backgroundCase: (label, n, since) =>
      `${label} +${n}${since === null ? "" : ` (since ${since})`}`,
    cut: (rest, since) => `… [+${rest} chars${since === null ? "" : `, since=${since}`}]`,
    askSettled: () => "(no longer awaits an answer)",
    vimarsha: (v) =>
      `❔ vimarsha #${v.seq}${v.name ? ` “${v.name}”` : ""} (${v.realm}${v.version === null ? "" : `, v${v.version}`}) ${v.posed ? "posed to your role" : "changed"}`,
  },
};
