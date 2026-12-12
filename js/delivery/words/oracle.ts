// Words for the verstak_oracle tool (three-part inquiry: what / why / provenance),
// narrow-capability refusals, hidden-skill fence, and mediator circuit breaker (graph @nks/nks-dev: #672, #12951-#13008).
import type { Lang } from "../lang.ts";
import { PRODUCT } from "../product.ts";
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
  guardEpistemic: (asked: string, ceiling: string, provenance: string) => string;
  guardOwnerAct: (what: string) => string;
  guardTimeless: (found: string) => string;
  guardReadOnly: (name: string, branch: string) => string;
  guardHiddenSkill: () => string;
  refuseMediatorCycle: (chain: string) => string;
  completenessNote: (showRefs?: boolean) => string;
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
      `[bridge] Unified semantic gateway to graph knowledge (${tool("oracle")}) via a three-part inquiry (what — subject, why — purpose for your current step, provenance — how it is known or witnessed): orient, recall decisions and grounds, inspect impact, select or record reality-verification rules, design, and record knowledge in the living language of the user's domain. Take a seat via ${tool("stand")} before the first write.`,
    what: () =>
      "Subject (what): the phenomenon, domain area, decision, open question, verification rule, or change under consideration.",
    why: () =>
      "Purpose (why): what decision, action, check, or update your current step needs this for.",
    provenance: () =>
      "Provenance (how known / by what authority): executed carrier check & output, inspected file or #N node, working hypothesis, human decision (in session, channel, case №N forward, or standing rule #N), or 'not yet checked — looking up recorded grounds'.",
    realm: () =>
      `Graph address (the full address from ${tool("realm")}(action="list"), rN, or mind); resolved from .${PRODUCT}.yaml or held seat when omitted.`,
    showRefs: () =>
      "Whether to show #N node numbers and №N case numbers in prose (defaults to false for mind, true for project graphs and Companion; structured nodes and cases are always returned in _meta).",
    outsideCapability: (name, caps, shown) =>
      `Refused (bridge): tool ${name} is hidden under this session's profile (${caps}). Available: ${shown}.${shown.includes(tool("oracle")) ? ` Use ${tool("oracle")} for graph knowledge.` : caps.split(",").includes("graph") ? " Use direct graph tools for graph knowledge." : ""}${shown.includes(tool("collab")) ? ` Use ${tool("collab")} for cases and messages.` : ""}`,
    startWord: (graph, holon, role) =>
      `You are the primary session in narrow mediator mode: raw graph tools are hidden; use ${tool("oracle")} (what / why / provenance) in the natural language of the user's domain. Binding (.${PRODUCT}.yaml): graph ${graph}${holon ? `, area #${holon}` : ""}${role ? `, role #${role}` : ""}. Orient via ${tool("oracle")} first, and take your role seat via ${tool("stand")} before the first write.`,
    oracleStart: (a) =>
      a.hasGraph && a.hasSecretary && !a.hasOracle
        ? `Work directly with graph ${a.graph}; use ${tool("collab")} and the ${PRODUCT} method \`collab\` (\`methods/collab.md\`) for cases and messages.`
        : `You are the primary session (not a subagent) in narrow mediator mode: low-level graph${a.hasSecretary ? " and case ledger" : ""} tools are hidden. Use ${tool("oracle")} (what / why / provenance) for graph and personal memory knowledge${a.hasSecretary ? ` and ${tool("collab")} for inbox digests, progress reports, and cards (it also filters live channel noise and steers proactively when urgent)` : ""}. Load the \`${PRODUCT}\` skill and follow only the slim main-agent methods (\`oracle\`, \`work\`${a.hasSecretary ? ", `collab`" : ""}: \`methods/oracle.md\`, \`methods/work.md\`${a.hasSecretary ? ", `methods/collab.md`" : ""}); do not read raw ontological methods or \`references/door-cases.md\`. Binding (.${PRODUCT}.yaml): graph ${a.graph}${a.holon ? `, area #${a.holon}` : ""}${a.role ? `, role #${a.role}` : ""}. Speak in the natural language of the user's domain without internal wire jargon. Three core duties: (1) call ${tool("oracle")} on entry, before asking the human anything potentially recorded, at every decision/rejection/risk/reality-rule moment, and at stage-end reconciliation (take your role seat via ${tool("stand")} before the first write)${a.hasSecretary ? ` and check active work via ${tool("collab")}` : ""}; (2) reality safety net — ${tool("oracle")} selects reality-verification rules, while you (or a cold verifier subagent) execute falsifiers on canonical carriers and pass observed execution + ceiling in provenance; (3) delegate cross-cutting design and heavy code-to-graph reconciliation to the local oracle-architect subagent on a strong model.`,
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
    guardEpistemic: (asked, ceiling, provenance) =>
      `ORACLE GUARD: epistemic_mode "${asked}" exceeds ceiling "${ceiling}" for provenance="${provenance}". Retry with epistemic_mode="${ceiling}".`,
    guardOwnerAct: (what) =>
      `ORACLE GUARD: owner volitive act (${what}) requires verifiable human authority in provenance (session/channel word, case №N record, or standing rule/goal #N). Use "chanda" (or "virodha" for active risk) instead.`,
    guardTimeless: (found) =>
      `ORACLE GUARD: name, body, and attrs must be timeless and free of git mechanics or tracker loanwords (found: ${found}). Move provenance into reasoning.`,
    guardReadOnly: (name, branch) =>
      `ORACLE GUARD: write tool ${name} is forbidden in read-only branch "${branch}".`,
    guardHiddenSkill: () =>
      `Refused (narrow mode): raw ontological and case-ledger methods are hidden from the main session — load the \`${PRODUCT}\` door and read only the slim main-agent methods (\`methods/oracle.md\`, \`methods/collab.md\`, \`methods/work.md\`), and use ${tool("oracle")} / ${tool("collab")} instead.`,
    refuseMediatorCycle: (chain) =>
      `MEDIATOR CIRCUIT BREAKER: cross-mediator recursion stopped (${chain}) — re-entering a visited mediator or exceeding one cross-mediator hop is forbidden.`,
    completenessNote: (showRefs = true) =>
      showRefs
        ? `[Completeness note: some inspected nodes have additional connections beyond the first page — pass a specific #N directly if an exhaustive dependency check is needed.]`
        : `[Completeness note: some inspected records have additional connections beyond the first page — ask about a specific topic if deeper traversal is needed.]`,
  },
};
