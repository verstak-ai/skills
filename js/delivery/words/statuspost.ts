// Busy line trim nudge and status address refusals (STATUS_POST).
import type { Lang } from "../lang.ts";

export interface StatusPostWords {
  /** A trimmed line: the bound the bridge knows, in characters; the cut tail ("" — not derived); the server's word ("" — none). */
  trimmed: (limit: number, cut: string, message: string) => string;
  /** The server's late frame about this line — in the next call's answer: trimmed or refused. */
  serverTrimmed: (doing: string, limit: number | null, message: string) => string;
  serverRejected: (code: string, message: string) => string;
  noAnswer: (error: string) => string;
  gone: (body: string) => string;
  refused: (status: number, body: string) => string;
  /** The channel goes through the dispatcher and no subscription carries it now. */
  notSubscribed: () => string;
  /** A live subscription carries the channel, but the line names no seat of it. */
  seatUnnamed: () => string;
  /** Why the line did not go: its time limit passed while it waited its turn. */
  late: () => string;
}

export const STATUS_POST: Readonly<Record<Lang, StatusPostWords>> = {
  en: {
    trimmed: (limit, cut, message) =>
      (message
        ? `the server trimmed the line: ${message}; the limit is ${limit} characters`
        : `the line is longer than the limit of ${limit} characters and was laid trimmed`) +
      " (the bound the bridge knows; the server did not name it as a number)" +
      (cut ? `; cut off: «${cut}»` : "") +
      "; rename it shorter",
    serverTrimmed: (doing, limit, message) =>
      `[verstak-bridge] the server trimmed the busy line${limit ? ` to ${limit} characters` : ""}: laid «${doing}»${message ? ` (${message})` : ""}; rename it shorter`,
    serverRejected: (code, message) =>
      `[verstak-bridge] the server refused the busy line: ${code || "no code"}${message ? ` — ${message}` : ""}; the line was not laid`,
    noAnswer: (error) => `Refused (bridge): the status address did not answer — ${error}`,
    gone: (body) =>
      `Refused (404) by the surface: ${body || "no body"} — this seat address no longer addresses: another holder's connect may have turned it, or another instance of the same session's bridge may have held it. Whose it is now, the bridge cannot know from here.`,
    refused: (status, body) => `Refused (${status}) by the surface: ${body || "no body"}`,
    notSubscribed: () =>
      "Refused (bridge): the channel goes through the dispatcher and no subscription carries it now — the line did not go; the old status address is called only after falling back to a socket",
    seatUnnamed: () =>
      "Refused (bridge): the channel's subscription lives, but the line names no seat — the channel carries several and the bridge does not know its own id; the line did not go",
    late: () => "its limit passed in the turn",
  },
};
