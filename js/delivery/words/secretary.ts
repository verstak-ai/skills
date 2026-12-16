// Words for the agent-secretary surface for cases and message stream (verstak_collab; graph
// @nks/nks-dev: #12978-#12987, #13260; the ledger canon: methodology #744, #850, #865).
import type { Lang } from "../lang.ts";
import { envName, PRODUCT } from "../product.ts";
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
  modelFallbackExhausted: (tierEnvVar: string, failures: string) => string;
  needSeat: () => string;
  guardAskTooLong: (len: number) => string;
  guardAskNeedRec: () => string;
  guardLineBadFormat: () => string;
  guardNumericKey: (key: string) => string;
  guardHistoryUnbounded: () => string;
  guardInviteHuman: () => string;
  guardUpdateOnlyRoom: () => string;
  guardChannelAction: (action: string) => string;
  guardChannelSendTarget: () => string;
}

export const SECRETARY_WORDS: Readonly<Record<Lang, SecretaryToolWords>> = {
  en: {
    description: () =>
      `[bridge] Agent-secretary for the case ledger and coordination (${tool("collab")}): a case is a ledger of state transitions ("[what stood] [what was done] = verdict"), not an agent chat room. Shields the main session from channel noise (steering only on human words or urgent collisions) and from natural-language what / why / provenance (no mode parameter, no trigger passwords) manages the ledger summary as the shared state cache (one accountable holder per named theme key — update/close exact named keys rather than re-reading full history, and never pass numeric [N] entry IDs as a key), transfers responsibility strictly via assignment cards (ask → answer(take) restating scope in own words → ack, never via free say), records the four ledger movements (took / changed / path wrong / done — verdicts strictly on observed outcomes with observation ceiling on ok, never effort or "no changes"), and separates movement summaries from situation assessments (verified facts vs unverified assumptions with falsification sign & fallback branch). Take a seat via ${tool("stand")} before mutating moves.`,
    what: () =>
      "What to do or read in the case ledger in natural session language: read ledger summary & named theme keys, record one of the four movements (took / changed / path wrong / done) on an exact named key, send or accept an assignment card (restating scope in own words), place an owner decision card, separate movement summary from situation assessment, or tidy finished cases.",
    why: () => "Context of active work, expectations, or why this coordination move is needed.",
    provenance: () =>
      "Carrier verification witness and ceiling (for outcome lines/cleanup) or option trade-offs and recommendation (for decision cards).",
    realm: () =>
      `Graph address (a full @handle/graph address, rN, or mind); resolved from .${PRODUCT}.yaml or the held seat when omitted.`,
    room: () =>
      "Optional case identifier: bare sequence N or UUID (displayed as case #N); auto-discovered by subject #N when omitted.",
    showRefs: () =>
      "Whether to show case #N and node #N numbers in prose (defaults to false for mind, true for project graphs and Companion; structured cases and nodes are always in _meta).",
    noRealm: () =>
      `Refused (${tool("collab")}): graph is not named by realm, .${PRODUCT}.yaml, or held seat.`,
    noApi: (why) => `Refused (${tool("collab")}): model service unavailable (${why}).`,
    modelFallbackExhausted: (tierEnvVar, failures) =>
      `Refused (${tool("collab")}): all candidate models failed — ${failures}. Next action: check or switch the helper model slot in Companion settings (/me/companion#byok) or ${tierEnvVar} (${envName("ORACLE_MODEL_")}*), or top up your BYOK provider key (/me/providers) / platform balance (/me/billing).`,
    needSeat: () =>
      `Refused (${tool("collab")}): take a role seat via ${tool("stand")} before writing to cases.`,
    guardAskTooLong: (len) =>
      `SECRETARY GUARD: ask text (${len} chars) exceeds the 600-char limit. Condense to ≤560 chars and retry.`,
    guardAskNeedRec: () =>
      `SECRETARY GUARD: yes_no and choice ask cards require payload.recommendation with option and why.`,
    guardLineBadFormat: () =>
      `SECRETARY GUARD: line.done must be a single clause ≤200 chars without newlines or semicolons.`,
    guardNumericKey: (key) =>
      `SECRETARY GUARD: field key ("${key}") cannot be a bare entry number [N]. Field key must be a meaningful subject theme name from the case ledger summary (${tool("case")} action="read"); pass the theme name and retry.`,
    guardHistoryUnbounded: () =>
      `SECRETARY GUARD: ${tool("case")}(action="history") with from_start=true or without a positive since / non-numeric named key re-reads the entire case history from the start. Use action="read" (ledger summary) or a narrow fetch with a positive since cursor or semantic theme key without from_start.`,
    guardInviteHuman: () =>
      `SECRETARY GUARD: never call invite on human roles or karta="me" — place an ask card directly on the human's role #N.`,
    guardUpdateOnlyRoom: () =>
      `SECRETARY GUARD: ${tool("update")} inside ${tool("collab")} may only set open_room on an existing subject node.`,
    guardChannelAction: (action) =>
      `SECRETARY GUARD: inside ${tool("collab")}, ${tool("channel")} permits only action="list" and one-way action="send" to the session's own human or their Companion (action="${action || "(empty)"}" is forbidden — manage seats via ${tool("stand")} and coordinate with agents in cases).`,
    guardChannelSendTarget: () =>
      `SECRETARY GUARD: one-way ${tool("channel")}(action="send") inside ${tool("collab")} is permitted only to the confirmed receiver of the session's own human (@handle) or their Companion (@handle:companion*); direct sends to other humans, peer agents outside cases, or without a confirmed account @handle are forbidden.`,
  },
};
