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
  /** Tools a refusal hid in this session (the core's bridge/mediator-hidden.ts): hidden — their names, open — what stays. */
  hiddenToolsNote: (hidden: string, open: string) => string;
  /** The built-in tokens ran out (graph @nks/nks-dev, node #14655 of the sibling): one word to the human per episode. */
  quotaExhausted: (o: {
    kind: "oracle" | "secretary";
    byokErrors?: readonly string[];
    unlocked: boolean;
    /** Already said in this episode: the agent gets one line, the human nothing more. */
    repeated: boolean;
  }) => string;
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
      `This session is switched to direct graph and case tools (${tool("orient")}, ${tool("look")}, ${tool("case")}, etc.): load the \`${PRODUCT}\` skill and go on yourself, they spend no built-in balance. If they are not in your tool list, the harness has not reread it: tell the human to restart the session.`,
    hiddenToolsNote: (hidden, open) =>
      `[bridge] ${hidden}: hidden in this session — do not call them. Open here: ${open}. If nothing was written, narrow the request and retry with the same tool; if a write may have landed, first read through it what landed. Refused again — tell the human or whoever gave you the work.`,
    quotaExhausted: ({ kind, byokErrors = [], unlocked, repeated }) => {
      const helper = kind === "oracle" ? "the Memory Oracle" : "the Case Secretary";
      const chosen = byokErrors.length
        ? `The model the human chose refused: ${byokErrors.slice(0, 2).join("; ")}. Check the key at /me/providers and the model choice at /me/companion#byok.`
        : "";
      if (repeated)
        return [
          `${helper} is still paused: built-in model tokens are exhausted. The human has been told — do not tell them again and do not repeat the call.`,
          chosen,
          unlocked ? `Work with the direct tools (${tool("orient")}, ${tool("case")}, etc.).` : "",
        ]
          .filter(Boolean)
          .join(" ");
      return [
        chosen,
        `Built-in model tokens are exhausted: ${helper} is paused, graph records and case messages are intact. Do not repeat the call; tell the human once and briefly: top up — /me/billing?tab=pay, change plan — /me/billing?tab=plans, connect an own key (BYOK, available on any paid plan) — /me/providers, choose helper models — /me/companion#byok.`,
        unlocked ? ORACLE_WORDS.en.directToolsUnlockedNote() : "",
      ]
        .filter(Boolean)
        .join("\n\n");
    },
  },
};
