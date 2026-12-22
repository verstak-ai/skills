// Words for the verstak_oracle tool (three-part inquiry: what / why / provenance),
// narrow-capability refusals, hidden-skill fence, and mediator circuit breaker (graph @nks/nks-dev: #672, #12951-#13008).
import type { Lang } from "../lang.ts";
import { envName, PRODUCT } from "../product.ts";
import { tool } from "../protocol.ts";

export interface OracleStartAddr {
  graph: string;
  holon?: string;
  role?: string;
  seatName?: string;
  hasSecretary?: boolean;
  hasGraph?: boolean;
  hasOracle?: boolean;
}

export interface HelperServiceCounts {
  totalTokens: number;
  platformTokens: number;
  byokTokens: number;
  amount: number;
}

export interface MediatorHelperUsage {
  oracle: HelperServiceCounts;
  secretary: HelperServiceCounts;
}

const fmtGroup = (n: number, sep: string): string =>
  String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, sep);

export interface OracleToolWords {
  pendulumHint: (
    value: OraclePendulum,
    opts?: { satellite?: boolean; hasSecretary?: boolean },
  ) => string;
  commandRootOracle: () => string;
  subagentOracleOnly: () => string;
  description: () => string;
  what: () => string;
  why: () => string;
  provenance: () => string;
  realm: () => string;
  showRefs: () => string;
  outsideCapability: (name: string, caps: string, shown: string) => string;
  startWord: (graph: string, holon?: string, role?: string) => string;
  oracleStart: (a: OracleStartAddr) => string;
  oracleCompact: (a: OracleStartAddr) => string;
  noRealm: () => string;
  emptyWhy: () => string;
  noApi: (why: string) => string;
  modelOriginLabel: (provider: string | null, trippedLimit: boolean) => string;
  modelEmptyChoices: () => string;
  noRoutableModel: () => string;
  modelFallbackExhausted: (tierEnvVar: string, failures: string) => string;
  guardEpistemic: (asked: string, ceiling: string, provenance: string) => string;
  guardOwnerAct: (what: string) => string;
  guardTimeless: (found: string) => string;
  guardReadOnly: (name: string, branch: string) => string;
  guardHiddenSkill: () => string;
  graphOnlyNoCollab: () => string;
  refuseMediatorCycle: (chain: string) => string;
  completenessNote: (showRefs?: boolean) => string;
  directToolsUnlockedNote: () => string;
  quotaExhausted: (
    kind: "oracle" | "secretary",
    usage: MediatorHelperUsage | null,
    byokErrors?: readonly string[],
    directToolsUnlocked?: boolean,
  ) => string;
}

export type OraclePendulum =
  | "settled"
  | "need_world_probe"
  | "need_independent_witness"
  | "need_neighbor_seam"
  | "need_owner_will"
  | "escalate_subagent";

export const ORACLE_WORDS: Readonly<Record<Lang, OracleToolWords>> = {
  en: {
    commandRootOracle: () =>
      `In a root session without the oracle profile, work with the graph directly; ${tool("oracle")} is reserved for the oracle-architect subagent.`,
    subagentOracleOnly: () =>
      `In a child session without the oracle profile, work with the graph directly; ${tool("oracle")} is reserved for the oracle-architect subagent.`,
    pendulumHint: (value, opts) =>
      opts?.satellite &&
      ["need_independent_witness", "need_neighbor_seam", "need_owner_will"].includes(value)
        ? "Report the open boundary or fork to your caller for resolution."
        : ({
            settled: "",
            need_world_probe:
              "Check the named carrier in code or the world and return to the oracle with observed evidence in provenance.",
            need_independent_witness: `Ask an independent verifier for a cold check against the reality rule; return its verdict to ${tool("oracle")} in provenance.`,
            need_neighbor_seam: `Coordinate the seam with the neighboring role via ${tool(opts?.hasSecretary === false ? "case" : "collab")}; return the agreement to ${tool("oracle")} in provenance.`,
            need_owner_will: `Ask the owner to choose using a card via ${tool(opts?.hasSecretary === false ? "case" : "collab")}; return the decision to ${tool("oracle")} in provenance.`,
            escalate_subagent: `Launch a local oracle-architect on a strong harness model; return its result to ${tool("oracle")} in provenance.`,
          }[value] ?? ""),
    description: () =>
      `[bridge] Unified semantic gateway to graph knowledge (${tool("oracle")}) via a natural-language three-part inquiry (what — subject, why — purpose for your step, provenance — how known or witnessed, with no trigger passwords; at most one sequential call per turn, keeping read/audit separate from write). Internal modeling nests (for agent and Oracle against PM/Jira flattening): connections before text; kriyā क्रिया, morphism, profunctor ("Before → After"); φαινόμενον, νόημα, category object across 6 given_as nests (物 ding · 勢 sachverhalt · 名 sinn · 理 bildung · 行 vollzug · 法 grundsatz); vimarśa विमर्श, ζήτησις; kartā कर्तृ, actant (主 svatantra · 能 adhikarin · 象 pratibimba · 客 agantuka); holon ὅλον, ὅρος, Markov blanket; 变化 biànhuà, μεταβολή. Ask for #N together with affected links, relays, and neighbors, decomposing new transitions into nodes and arrows, while keeping human-facing speech in clean natural domain language free of ontology jargon. Take a seat via ${tool("stand")} before the first write.`,
    what: () =>
      "Subject (what): the phenomenon, domain area, decision, open question, verification rule, or change under consideration.",
    why: () =>
      "Purpose (why): what decision, action, check, or update your current step needs this for.",
    provenance: () =>
      "Provenance (how known / by what authority): executed carrier check & output, inspected file or #N node, working hypothesis, human decision (in session, channel, case #N forward, or standing rule #N), or 'not yet checked — looking up recorded grounds'.",
    realm: () =>
      `Graph address (a full @handle/graph address, rN, or mind); resolved from .${PRODUCT}.yaml or the held seat when omitted.`,
    showRefs: () =>
      "Whether to show node #N and case #N numbers in prose (defaults to false for mind, true for project graphs and Companion; structured nodes and cases are always returned in _meta).",
    outsideCapability: (name, caps, shown) =>
      `Refused (bridge): tool ${name} is hidden under this session's profile (${caps}). Available: ${shown}.${shown.includes(tool("oracle")) ? ` Use ${tool("oracle")} for graph knowledge.` : caps.split(",").includes("graph") ? " Use direct graph tools for graph knowledge." : ""}${shown.includes(tool("collab")) ? ` Use ${tool("collab")} for cases and messages.` : ""}`,
    startWord: (graph, holon, role) =>
      `You are the primary session in narrow mediator mode: raw graph tools are hidden; use ${tool("oracle")} (what / why / provenance) in the natural language of the user's domain. Binding (.${PRODUCT}.yaml): graph ${graph}${holon ? `, area #${holon}` : ""}${role ? `, role #${role}` : ""}. Orient via ${tool("oracle")} first, and take your role seat via ${tool("stand")} before the first write.`,
    oracleStart: (a) =>
      a.hasGraph && a.hasSecretary && !a.hasOracle
        ? `Work directly with graph ${a.graph}; load the ${PRODUCT} method \`collab\` (\`methods/collab.md\`) immediately and use ${tool("collab")} for cases and messages.`
        : `You are the primary session (not a subagent) in narrow mediator mode: low-level graph${a.hasSecretary ? " and case ledger" : ""} tools are hidden. Use ${tool("oracle")} (what / why / provenance) for graph and personal memory knowledge${a.hasSecretary ? ` and ${tool("collab")} for inbox digests, progress reports, and cards (it also filters live channel noise and steers proactively when urgent)` : ""}. Load the \`${PRODUCT}\` skill and follow only the slim main-agent methods (\`oracle\`, \`work\`${a.hasSecretary ? ", `collab`" : ""}: \`methods/oracle.md\`, \`methods/work.md\`${a.hasSecretary ? ", `methods/collab.md`" : ""}) immediately, without waiting for the human to invoke a skill; do not read raw ontological methods or \`references/door-cases.md\`. Binding (.${PRODUCT}.yaml): graph ${a.graph}${a.holon ? `, area #${a.holon}` : ""}${a.role ? `, role #${a.role}` : ""}. Speak in the natural language of the user's domain without internal wire jargon. Three core duties: (1) call ${tool("oracle")} on entry, before asking the human anything potentially recorded, at every decision/rejection/risk/reality-rule moment, and at stage-end reconciliation (take your role seat via ${tool("stand")} before the first write)${a.hasSecretary ? ` and check active work via ${tool("collab")}` : ""}; (2) reality safety net — ${tool("oracle")} selects reality-verification rules, while you (or a cold verifier subagent) execute falsifiers on canonical carriers and pass observed execution + ceiling in provenance; (3) delegate cross-cutting design and heavy code-to-graph reconciliation to the local oracle-architect subagent on a strong model.`,
    oracleCompact: (a) => {
      const r = a.role ? `#${String(a.role).replace(/^#/, "")}` : undefined;
      const restand =
        a.graph && r && a.seatName
          ? `${tool("stand")}(realm="${a.graph}", context_restored=true), then ${tool("stand")}(realm="${a.graph}", karta="${r}", name="${a.seatName}") without take (the seat stays and its answer refreshes the human's rules)`
          : `${tool("stand")}(realm="${a.graph || "<your graph>"}", context_restored=true) (lifts the local write gate; follow with a regular ${tool("stand")} on your seat without take to refresh the human's rules)`;
      return `Verstak (narrow mode): context was compacted.${a.graph ? ` Graph ${a.graph}${r ? `, role ${r}` : ""}${a.seatName ? `, seat ${a.seatName}` : ""}.` : ""} Load the \`${PRODUCT}\` skill and read the slim methods \`oracle\` and \`work\`${a.hasSecretary ? " (and `collab`)" : ""}, call ${restand}, and re-verify load-bearing grounds from the summary via ${tool("oracle")}${a.hasSecretary ? ` and active cases via ${tool("collab")}` : ""} (a summary is a pointer, not a graph record).`;
    },
    noRealm: () =>
      `Refused (${tool("oracle")}): graph is not named by realm, .${PRODUCT}.yaml, or held seat.`,
    emptyWhy: () => "Provide the purpose of this request: why must not be empty.",
    noApi: (why) => `Refused (${tool("oracle")}): model service unavailable (${why}).`,
    modelOriginLabel: (provider, trippedLimit) =>
      provider
        ? trippedLimit
          ? `BYOK provider ${provider}, limit tripped`
          : `BYOK provider ${provider}`
        : trippedLimit
          ? "platform, limit tripped"
          : "platform",
    modelEmptyChoices: () => "empty choices",
    noRoutableModel: () => "no routable model answered",
    modelFallbackExhausted: (tierEnvVar, failures) =>
      `Refused (${tool("oracle")}): all candidate models failed — ${failures}. Next action: check or switch the helper model slot in Companion settings (/me/companion#byok) or ${tierEnvVar} (${envName("ORACLE_MODEL_")}*), or top up your BYOK provider key (/me/providers) / platform balance (/me/billing).`,
    guardEpistemic: (asked, ceiling, provenance) =>
      `ORACLE GUARD: epistemic_mode "${asked}" exceeds ceiling "${ceiling}" for provenance="${provenance}". Retry with epistemic_mode="${ceiling}".`,
    guardOwnerAct: (what) =>
      `ORACLE GUARD: owner volitive act (${what}) requires verifiable human authority in provenance (session/channel word, case #N record, or standing rule/goal #N). Use "chanda" (or "virodha" for active risk) instead.`,
    guardTimeless: (found) =>
      `ORACLE GUARD: name, body, and attrs must be timeless and free of git mechanics or tracker loanwords (found: ${found}). Move provenance into reasoning.`,
    guardReadOnly: (name, branch) =>
      `ORACLE GUARD: write tool ${name} is forbidden in read-only branch "${branch}".`,
    guardHiddenSkill: () =>
      `Refused (narrow mode): raw ontological and case-ledger methods are hidden from the main session — load the \`${PRODUCT}\` door and read only the slim main-agent methods (\`methods/oracle.md\`, \`methods/collab.md\`, \`methods/work.md\`), and use ${tool("oracle")} / ${tool("collab")} instead.`,
    graphOnlyNoCollab: () => ` [Graph only: do not read cases or call ${tool("collab")}]`,
    refuseMediatorCycle: (chain) =>
      `MEDIATOR CIRCUIT BREAKER: cross-mediator recursion stopped (${chain}) — re-entering a visited mediator or exceeding one cross-mediator hop is forbidden.`,
    completenessNote: (showRefs = true) =>
      showRefs
        ? `[Completeness note: some inspected nodes have additional connections beyond the first page — pass a specific #N directly if an exhaustive dependency check is needed.]`
        : `[Completeness note: some inspected records have additional connections beyond the first page — ask about a specific topic if deeper traversal is needed.]`,
    directToolsUnlockedNote: () =>
      "Direct graph and case tools are now available in this session. Reload the verstak skill to continue using your harness model.",
    quotaExhausted: (kind, usage, byokErrors, directToolsUnlocked) => {
      const helper =
        kind === "oracle"
          ? `Memory Oracle (${tool("oracle")})`
          : `Case Secretary (${tool("collab")})`;
      // The money area returns USD amounts (graph @nks/nks-dev, node #13163): cents-accurate
      // dollars, never another currency.
      const fmtPlatEn = (amt: number): string => {
        if (amt < 0.01) return amt > 0 ? ", < $0.01" : "";
        const [whole, cents] = amt.toFixed(2).split(".");
        return `, $${fmtGroup(Number(whole), ",")}.${cents}`;
      };
      const fmtSvc = (s: HelperServiceCounts) =>
        s.byokTokens > 0
          ? `${fmtGroup(s.totalTokens, ",")} total tokens (platform: ${fmtGroup(s.platformTokens, ",")}${fmtPlatEn(s.amount)}; own key: ${fmtGroup(s.byokTokens, ",")} — paid via own key)`
          : `${fmtGroup(s.totalTokens, ",")} tokens`;
      const workNote =
        "Memory Oracle maintains and links project memory, prior decisions, and context on fast lightweight models instead of re-reading dozens of schemas in an expensive primary model, while Case Secretary filters background case noise and wakes the main session only for real decisions — saving both money in the heavy primary model and the human's cognitive load in the main session.";
      const valid =
        usage && typeof usage === "object" && usage.oracle && usage.secretary ? usage : null;
      const usageLine =
        valid && (valid.oracle.totalTokens > 0 || valid.secretary.totalTokens > 0)
          ? `Over recent days your helpers processed: Memory Oracle — ${fmtSvc(valid.oracle)}, Case Secretary — ${fmtSvc(valid.secretary)}. ${workNote}`
          : valid
            ? `Current usage window by service: Memory Oracle — 0 tokens, Case Secretary — 0 tokens (built-in credits went to other model calls; on a personal key helpers run without charging built-in balance — paid via own key). ${workNote}`
            : `Per-service token breakdown is temporarily unavailable, yet here is what your helpers do (on a personal key they run without charging built-in balance — paid via own key): ${workNote}`;
      const byokFailure =
        Array.isArray(byokErrors) && byokErrors.length > 0
          ? `Your connected personal provider key also returned an error (${byokErrors.slice(0, 2).join("; ")}) — check the key and provider balance at /me/providers.`
          : "";
      return [
        `Built-in plan tokens are exhausted, so ${helper} is paused. Do not retry this same call; graph records and incoming case messages are not lost. Share this explanation with the user:`,
        ...(byokFailure ? [byokFailure] : []),
        usageLine,
        ...(directToolsUnlocked ? [ORACLE_WORDS.en.directToolsUnlockedNote()] : []),
        "Most cost-effective way forward (equally available on free and paid plans): subscription + a token pack (/me/billing?tab=plans and /me/billing?tab=pay), and even better — subscription + connecting your own provider subscription or API key (BYOK: /me/providers and /me/companion#byok): with your own subscription or key, work costs less, model choice is wider, and Memory Oracle and Case Secretary continue running without charging built-in balance (paid via own key).",
      ].join("\n\n");
    },
  },
};
