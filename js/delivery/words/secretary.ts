// Words of the agent-secretary surface for cases (verstak_collab; graph @nks/nks-dev: #12978-#12987,
// #13260, #14805): the tool's description and the bridge's own refusals; the Secretary's answers and
// refusals come from the server.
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
  /** The server does not list the Secretary's tool: nothing was sent. */
  noServer: () => string;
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
      "Optional case number in this graph. Give the bare number N for case #N. If omitted, the Secretary looks up the case by subject.",
    showRefs: () =>
      "Whether to show case #N and node #N numbers in prose (defaults to false for mind, true for project graphs and Companion; structured cases and nodes are always in _meta).",
    noRealm: () =>
      `Refused (${tool("collab")}): graph is not named by realm, .${PRODUCT}.yaml, or held seat.`,
    noServer: () =>
      `Refused (${tool("collab")}): the server does not offer the case secretary, and it does not run on this machine. Nothing was sent or written; a retry will not help — tell your user.`,
  },
};
