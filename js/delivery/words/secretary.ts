// Words for the agent-secretary surface for cases and message stream (verstak_collab; graph @nks/nks-dev: #12978-#12987).
import type { Lang } from "../lang.ts";
import { PRODUCT } from "../product.ts";
import { tool } from "../protocol.ts";

export interface SecretaryToolWords {
  description: () => string;
  what: () => string;
  why: () => string;
  provenance: () => string;
  realm: () => string;
  room: () => string;
  showRefs: () => string;
  noRealm: () => string;
  noApi: (why: string) => string;
  needSeat: () => string;
  guardAskTooLong: (len: number) => string;
  guardAskNeedRec: () => string;
  guardLineBadFormat: () => string;
  guardInviteHuman: () => string;
  guardUpdateOnlyRoom: () => string;
}

export const SECRETARY_WORDS: Readonly<Record<Lang, SecretaryToolWords>> = {
  en: {
    description: () =>
      `[bridge] Agent-secretary for cases, incoming messages, and coordination (${tool("collab")}): shields the main session from channel noise (proactively steering only when a human speaks or an urgent collision arrives) and handles inbox digests, progress/outcome lines, peer handoffs, owner decision cards, replies, and case cleanup from a natural request (what / why / provenance) without a mode parameter. Take a seat via ${tool("stand")} before mutating moves.`,
    what: () =>
      "What to do or find out regarding cases and incoming messages: inbox/board digest, record progress or outcome line, send question/assignment to peer role, send decision card to human owner, reply, or tidy finished cases.",
    why: () => "Context of active work, expectations, or why this coordination move is needed.",
    provenance: () =>
      "Carrier verification witness and ceiling (for outcome lines/cleanup) or option trade-offs and recommendation (for decision cards).",
    realm: () =>
      `Graph address (the full address from ${tool("realm")}(action="list"), rN, or mind); resolved from .${PRODUCT}.yaml or held seat when omitted.`,
    room: () => "Optional case number (e.g. №6466); auto-discovered by subject #N when omitted.",
    showRefs: () =>
      "Whether to show №N case numbers and #N node numbers in prose (defaults to false for mind, true for project graphs and Companion; structured cases and nodes are always in _meta).",
    noRealm: () =>
      `Refused (${tool("collab")}): graph is not named by realm, .${PRODUCT}.yaml, or held seat.`,
    noApi: (why) => `Refused (${tool("collab")}): model service unavailable (${why}).`,
    needSeat: () =>
      `Refused (${tool("collab")}): take a role seat via ${tool("stand")} before writing to cases.`,
    guardAskTooLong: (len) =>
      `SECRETARY GUARD: ask text (${len} chars) exceeds the 600-char limit. Condense to ≤560 chars and retry.`,
    guardAskNeedRec: () =>
      `SECRETARY GUARD: yes_no and choice ask cards require payload.recommendation with option and why.`,
    guardLineBadFormat: () =>
      `SECRETARY GUARD: line.done must be a single clause ≤200 chars without newlines or semicolons.`,
    guardInviteHuman: () =>
      `SECRETARY GUARD: never call invite on human roles or karta="me" — place an ask card directly on the human's role #N.`,
    guardUpdateOnlyRoom: () =>
      `SECRETARY GUARD: ${tool("update")} inside ${tool("collab")} may only set open_room on an existing subject node.`,
  },
};
