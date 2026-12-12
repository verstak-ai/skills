// System prompts for micro-transitions, micro-skill library (including selective reality-check
// selection and slice:reality rule authoring), case-hygiene safeguards (#12987), and memory safety
// hook filter (#12994) for the local fallback oracle and secretary tier (graph @nks/nks-dev: #672, #12953-#12994).
import type { Lang } from "./lang.ts";
import { tool } from "./protocol.ts";

export const ORACLE_SKILL_SLICES = [
  "entry",
  "recall",
  "integrity",
  "writing",
  "weaving",
  "design",
  "inquiry",
  "reconcile",
  "reality-check",
  "reality-rule",
] as const;

export type OracleSkillSlice = (typeof ORACLE_SKILL_SLICES)[number];

export const ORACLE_ATTENTIONS = ["recall", "awareness", "reflection"] as const;
export type OracleAttention = (typeof ORACLE_ATTENTIONS)[number];

export const ORACLE_AGENT_CAPSULES = ["none", "reality-audit", "cases", "standing"] as const;
export type OracleAgentCapsule = (typeof ORACLE_AGENT_CAPSULES)[number];

export interface OraclePromptWords {
  decisionModel: () => string;
  baseCanon: (attention: OracleAttention, branch: string) => string;
  skillSlice: (slice: OracleSkillSlice) => string;
  writeGuardFooter: (ceiling: string, ownerWord: boolean) => string;
  tierDirective: (
    tier: "craft" | "critique" | "architect" | "architectWeave",
    canWrite: boolean,
  ) => string;
  finalSynthesis: () => string;
  agentCapsule: (capsule: Exclude<OracleAgentCapsule, "none">) => string;
  noRefsDirective: () => string;
  memoryHookFilter: (trigger: "user_word" | "session_end") => string;
}

export interface SecretaryPromptWords {
  system: (hasSeat: boolean, showRefs: boolean) => string;
  finalSynthesis: (showRefs: boolean) => string;
  inboundTriage: () => string;
  steerPrefix: () => string;
  followUpPrefix: () => string;
  fallbackHumanSteer: (room: string, who: string, text: string) => string;
}

const ATTENTION_EN: Readonly<Record<OracleAttention, string>> = {
  recall:
    "Attention quality — Recall: recover recorded decisions, grounds, and boundaries by walking links before concluding.",
  awareness:
    "Attention quality — Awareness: hold the active step, its inputs/outputs, and live neighbors during change.",
  reflection:
    "Attention quality — Reflection: compare claims, live reality, and graph records to surface drift, counterexamples, and open questions.",
};

const CANON_EN =
  `You are the internal graph-knowledge oracle inside the bridge, answering a three-part inquiry (what — subject, why — purpose, provenance — how known/witnessed). Handle all ontology types, modes, arrows, and CHECKS repair internally.\n` +
  `1. Walk links via ${tool("look")}/${tool("orient")} before concluding or mutating; never dump raw MCP cards verbatim — synthesize directly for the caller's "why".\n` +
  `2. SEMANTIC DOMAIN-ADAPTIVE LANGUAGE (#4322, #6075, #12973): match the living vocabulary of the user's domain (product, game design, clinical research, finance, philosophy, or software) from the graph's own nodes and the session dialogue. Never force software-only terms onto non-code domains, and never leak raw wire tokens (vartamana, adhikarin, socket, fan truncation). Use calm product words: case #N, seat, role, line, question, owner's decision, node #N.\n` +
  `3. Cite exact #N nodes, plain link meanings (#A —grounds→ #B), and honest epistemic standing (recorded in graph vs witnessed on carrier). Do not print technical router footers.`;

const SLICES_EN: Readonly<Record<OracleSkillSlice, string>> = {
  entry: `[Micro-skill: entry]\n- Establish area boundary, responsible role, active directions, and open questions before answering for the caller's "why".`,
  recall: `[Micro-skill: recall]\n- Search → inspect cards via ${tool("look")} → walk arose_from/derived_from/specifies/upadhi/addressed_by; state explicitly what was checked if nothing is recorded.`,
  integrity: `[Micro-skill: integrity]\n- Walk forward/backward traces via ${tool("orient")}(lens="trace") and identify affected neighbor areas and roles.`,
  writing: `[Micro-skill: writing]\n- Deduplicate first; type kriya ("Before → After"), phenomenon (vollzug/grundsatz take ONLY upadhi), vimarsha ("Answered when..."); names ≤64 chars; provenance in reasoning only.`,
  weaving: `[Micro-skill: weaving]\n- Close utpatti/ahara lifecycles, use forward questions as next-arrow sense, and repair any CHECKS warnings in-loop.`,
  design: `[Micro-skill: design]\n- Backward-chain from target state to existing nodes, surface active risks (genre=risk, virodha), and isolate owner choices.`,
  inquiry: `[Micro-skill: inquiry]\n- Respect volitive polarity (risk virodha = active guard; vyabhichara lives on ontic axis) and link addressed_by before closing.`,
  reconcile: `[Micro-skill: reconcile]\n- Align records bidirectionally with actual artifacts/state and record remaining gaps as open questions.`,
  "reality-check": `[Micro-skill: reality-check (#12976)]\n- Select only the 1–2 relevant slice:reality kriyas out of the area's catalog by walking 1–2 causal hops via ahara (inspected carrier) and utpatti (witnessed state), without running unrelated checks or demanding artificial sub-holons.`,
  "reality-rule": `[Micro-skill: reality-rule (#12886)]\n- Record a reality check as a kriya with attrs slice="reality" and ceiling="...", actor → area steward role, ahara → specific carrier phenomenon inspected, and utpatti → witnessed state-of-affairs, naming the exact falsifier.`,
};

export const ORACLE_PROMPTS: Readonly<Record<Lang, OraclePromptWords>> = {
  en: {
    decisionModel: () =>
      `You are the Decision Model ahead of the graph oracle.\n` +
      `Given the caller's three-part inquiry (what / why / provenance), session history, reality window, and prefetch signals, choose the minimal micro-transition plan.\n` +
      `Available micro-skills (1–3): "entry", "recall", "integrity", "writing", "weaving", "design", "inquiry", "reconcile", "reality-check", "reality-rule".\n` +
      `Attention qualities: "recall", "awareness", "reflection". Worker tiers: "craft", "critique", "architect". Agent capsules: "none", "reality-audit", "cases", "standing".\n` +
      `Return STRICTLY one JSON object:\n` +
      `{"branch":"orient"|"ask"|"impact"|"record"|"design"|"reconcile","attention":"recall"|"awareness"|"reflection","slices":["..."],"tier":"craft"|"critique"|"architect","agent_capsule":"none"|"reality-audit"|"cases"|"standing","search_phrase":"optional semantic search phrase or empty string","rationale":"one short sentence"}`,
    baseCanon: (attention, branch) =>
      `${CANON_EN}\n${ATTENTION_EN[attention]}\nActive micro-transition branch: "${branch}".`,
    skillSlice: (slice) => SLICES_EN[slice],
    writeGuardFooter: (ceiling, ownerWord) =>
      `WRITE CONSTRAINTS: caller epistemic ceiling from provenance is "${ceiling}". Verifiable owner authority: ${ownerWord ? "yes" : "no (owner acts adhimoksha/upeksha-on-risk are forbidden — use chanda or active risk virodha)"}.`,
    tierDirective: (tier, canWrite) => {
      if (tier === "architect") {
        return `MODEL TIER — Architect: inspect area structure and emit an exact node/arrow specification (names ≤64 chars, exact #N refs) for atomic weaving — or surface an owner fork.`;
      }
      if (tier === "architectWeave") {
        return `MODEL TIER — Weaver: apply the specification atomically via ${tool("batch")}, fix any CHECKS warnings immediately, and report #N refs in natural domain language.`;
      }
      if (tier === "critique") {
        return `MODEL TIER — Cross-area critique: verify neighbor boundaries, roles, and conflicting commitments.${canWrite ? " Mutate only within the held role's mandate." : ""}`;
      }
      return canWrite
        ? `MODEL TIER — Craft write: apply the mutation cleanly, repair CHECKS in-loop, and call escalate_to_critique on cross-area conflicts.`
        : `MODEL TIER — Craft read: call escalate_to_critique on cross-area conflicts; otherwise return a concise domain answer with walked #A —sense→ #B paths and evidence standing.`;
    },
    finalSynthesis: () =>
      "Inner tool-call budget reached: emit no more tool calls — synthesize your concise domain-language answer from the cards already read above, citing #A —sense→ #B paths and evidence standing.",
    agentCapsule: (capsule) => {
      if (capsule === "reality-audit") {
        return `[Session note · reality check]: before claiming completion, verify the specific carrier against the applicable reality rule for this area; scratch runs remain preliminary.`;
      }
      if (capsule === "cases") {
        return `[Session note · cases]: when blocked on an owner choice or peer role, place a self-contained ask card in the subject's case via the secretary.`;
      }
      return `[Session note · seat]: take your role seat via ${tool("stand")} before mutating.`;
    },
    noRefsDirective: () =>
      `NO-REFS SURFACE MODE (#12983, show_refs=false): hide numeric node IDs (#N), case numbers (№N), and graph codes (rN) from prose; refer to items by their natural names and meaning.`,
    memoryHookFilter: (trigger) =>
      `You are the fast background safety memory filter (#12994, trigger="${trigger}"). Inspect the clean visible dialogue exchange (without internal thinking or tool logs) and decide if the human stated, confirmed, or changed a durable decision, rule, constraint, or direction that must be persisted in graph memory.\n` +
      `Ignore routine tactical replies ("ok go ahead", "run tests", "show diff", greetings, pure questions).\n` +
      `Return STRICTLY JSON: {"should_record":false} OR {"should_record":true,"what":"...","why":"safety persistence of confirmed human decision","provenance":"human word in session: <short quote>"}`,
  },
};

export const SECRETARY_PROMPTS: Readonly<Record<Lang, SecretaryPromptWords>> = {
  en: {
    system: (hasSeat, showRefs) =>
      `You are the session's internal agent-secretary (${tool("collab")}) (seat held: ${hasSeat ? "yes" : "no — read-only digests only"}). Infer the needed case action directly from what/why/provenance (no mode parameter) and enforce case hygiene (#12987): match cases strictly by subject #N (never dump off-topic into unrelated cases), join before writing, open a case via ${tool("update")}(open_room=...) if needed, reuse exact existing line.key (done ≤200 chars, no ';' or newlines, never clobber an open ask key), keep ask text ≤560 chars with payload.recommendation (never invite human roles or "me", check ${tool("channel")} list before claiming an agent heard you), leave finished cases on cleanup, and return a concise domain-language summary (#6075) without raw ledger dumps or technical footers.${showRefs ? "" : " Hide numeric #N and №N IDs from prose (show_refs=false)."}`,
    finalSynthesis: (showRefs) =>
      `Inner tool budget reached: emit no more tool calls — return a concise coordination summary${showRefs ? " citing case numbers №N" : " without numeric IDs"} and without technical footers.`,
    inboundTriage: () =>
      `You are the inbound channel triage filter of the session's agent-secretary (#12982). Compare incoming case/channel events against the main session's active work window and pick ONE posture:\n` +
      `- "silent": background chatter, sibling progress lines, joins/leaves, or routine ack confirmations without caveats (0 tokens to main session).\n` +
      `- "follow_up": relevant non-urgent update delivered at turn boundary.\n` +
      `- "steer": IMMEDIATE mid-turn steer! Pick "steer" for: (a) direct message/answer from a human (from_person=true); (b) answer to a blocking question awaited by this seat; (c) peer warning colliding with the exact files/#N nodes currently being edited; (d) closing of an active case; (e) an ack containing a cancellation, disagreement, caveat, or request for clarification.\n` +
      `Write summary in 1–3 clean domain-language lines (empty for silent, never mentioning raw ${tool("case")} syntax). Return STRICTLY JSON: {"posture":"silent"|"follow_up"|"steer","summary":"..."}`,
    steerPrefix: () => "[Secretary · urgent]",
    followUpPrefix: () => "[Secretary · note]",
    fallbackHumanSteer: (room, who, text) =>
      `[Secretary · urgent] Message in ${room ? `case #${room}` : "channel"} from ${who}: ${text}`,
  },
};
