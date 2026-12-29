// Words for the verstak_oracle tool (three-part inquiry). The agent sees the public form,
// intention / text / provenance (graph @nks/nks-dev, node #15557); the wire and the engine keep what / why (#12984).
// Also narrow-capability refusals, hidden-skill fence, and mediator circuit breaker (#672, #12951-#13008).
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
  /** The three questions of the call as the harness reads them (#15557). */
  intention: () => string;
  text: () => string;
  provenance: () => string;
  realm: () => string;
  showRefs: () => string;
  outsideCapability: (name: string, caps: string, shown: string) => string;
  startWord: (graph: string, holon?: string, role?: string) => string;
  oracleStart: (a: OracleStartAddr) => string;
  oracleCompact: (a: OracleStartAddr) => string;
  noRealm: () => string;
  /** Neither intention nor why names the purpose of the call. */
  emptyIntention: () => string;
  /** Halves came, no whole pair; given — the field names as they came. */
  partialPair: (given: string) => string;
  /** The client's idempotency_key is not of the agreed form (#15410); name — the tool. */
  badKey: (name: string) => string;
  /** Both pairs came and say different things. */
  conflictingPairs: () => string;
  /** The server does not list the Oracle's tool: nothing was sent. */
  noServer: () => string;
  modelOriginLabel: (provider: string | null, trippedLimit: boolean) => string;
  modelEmptyChoices: () => string;
  noRoutableModel: () => string;
  modelFallbackExhausted: (tierEnvVar: string, failures: string) => string;
  guardHiddenSkill: () => string;
  graphOnlyNoCollab: () => string;
  refuseMediatorCycle: (chain: string) => string;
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
      `[bridge] Unified semantic gateway to graph knowledge (${tool("oracle")}) via a natural-language three-part inquiry (intention — what you want to achieve now, text — what you have come with, provenance — how you know it, with no trigger passwords; at most one sequential call per turn, keeping read/audit separate from write). Ask what changes, who acts, what they need and who uses the result. Check earlier decisions and contrary evidence. Return the observed outcome and its limits. Take a seat via ${tool("stand")} before the first write.`,
    intention: () =>
      "What do you want to achieve right now? Which decision or next step depends on the answer?",
    text: () =>
      "What have you come with? Pass the question itself, the words, the observation or the material. Keep the conditions, the exceptions and other people's quotes. Your own words are fine — no node numbers, no choice of operation.",
    provenance: () =>
      "How do you know this? What did you see yourself, what did you read or hear, what do you assume? For a check, name the source, the conditions and the result. If you are only looking so far, say so.",
    realm: () =>
      `Graph address (a full @handle/graph address, rN, or mind); resolved from .${PRODUCT}.yaml or the held seat when omitted.`,
    showRefs: () =>
      "Whether to show node #N and case #N numbers in prose (defaults to false for mind, true for project graphs and Companion; structured nodes and cases are always returned in _meta).",
    outsideCapability: (name, caps, shown) =>
      `Refused (bridge): tool ${name} is hidden under this session's profile (${caps}). Available: ${shown}.${shown.includes(tool("oracle")) ? ` Use ${tool("oracle")} for graph knowledge.` : caps.split(",").includes("graph") ? " Use direct graph tools for graph knowledge." : ""}${shown.includes(tool("collab")) ? ` Use ${tool("collab")} for cases and messages.` : ""}`,
    startWord: (graph, holon, role) =>
      `You are the primary session using mediators. Use ${tool("oracle")} (intention / text / provenance) in the natural language of the user's domain. Binding (.${PRODUCT}.yaml): graph ${graph}${holon ? `, area #${holon}` : ""}${role ? `, role #${role}` : ""}. Orient via ${tool("oracle")} first, and take your role seat via ${tool("stand")} before the first write.`,
    oracleStart: (a) =>
      a.hasGraph && a.hasSecretary && !a.hasOracle
        ? `Work directly with graph ${a.graph}; load the ${PRODUCT} method \`collab\` (\`methods/collab.md\`) immediately and use ${tool("collab")} for cases and messages.`
        : `You are the primary session (not a subagent) using mediators even when other tools are listed. Use ${tool("oracle")} (intention / text / provenance) for graph and personal memory knowledge${a.hasSecretary ? ` and ${tool("collab")} for inbox digests, progress reports, and cards (it also filters live channel noise and steers proactively when urgent)` : ""}. Load the \`${PRODUCT}\` skill and begin with the main-agent methods (\`oracle\`, \`work\`${a.hasSecretary ? ", `collab`" : ""}: \`methods/oracle.md\`, \`methods/work.md\`${a.hasSecretary ? ", `methods/collab.md`" : ""}) immediately, without waiting for the human to invoke a skill. If a mediator fails, read \`references/direct.md\`. Binding (.${PRODUCT}.yaml): graph ${a.graph}${a.holon ? `, area #${a.holon}` : ""}${a.role ? `, role #${a.role}` : ""}. Speak in the natural language of the user's domain without internal wire jargon. Three core duties: (1) call ${tool("oracle")} on entry, before asking the human anything potentially recorded, at every decision/rejection/risk/reality-rule moment, and at stage-end reconciliation (take your role seat via ${tool("stand")} before the first write)${a.hasSecretary ? ` and check active work via ${tool("collab")}` : ""}; (2) reality safety net — ${tool("oracle")} selects reality-verification rules, while you (or a cold verifier subagent) execute falsifiers on canonical carriers and pass observed execution + ceiling in provenance; (3) delegate cross-cutting design and heavy code-to-graph reconciliation to the local oracle-architect subagent on a strong model.`,
    oracleCompact: (a) => {
      const r = a.role ? `#${String(a.role).replace(/^#/, "")}` : undefined;
      const restand =
        a.graph && r && a.seatName
          ? `${tool("stand")}(realm="${a.graph}", context_restored=true), then ${tool("stand")}(realm="${a.graph}", karta="${r}", name="${a.seatName}") without take (the seat stays and its answer refreshes the human's rules)`
          : `${tool("stand")}(realm="${a.graph || "<your graph>"}", context_restored=true) (lifts the local write gate; follow with a regular ${tool("stand")} on your seat without take to refresh the human's rules)`;
      return `Verstak: context was compacted.${a.graph ? ` Graph ${a.graph}${r ? `, role ${r}` : ""}${a.seatName ? `, seat ${a.seatName}` : ""}.` : ""} Load the \`${PRODUCT}\` skill and read the methods \`oracle\` and \`work\`${a.hasSecretary ? " (and `collab`)" : ""}, call ${restand}, and re-verify load-bearing grounds from the summary via ${tool("oracle")}${a.hasSecretary ? ` and active cases via ${tool("collab")}` : ""} (a summary is a pointer, not a graph record).`;
    },
    noRealm: () =>
      `Refused (${tool("oracle")}): graph is not named by realm, .${PRODUCT}.yaml, or held seat.`,
    emptyIntention: () =>
      `Refused (${tool("oracle")}): the purpose of the request is not named — fill in intention: what you want to achieve now (the field's former name is why). Nothing was sent.`,
    partialPair: (given) =>
      `Refused (${tool("oracle")}): incomplete pair — only ${given} came. One full pair is needed: intention and text (the former names are why and what). Nothing was sent.`,
    badKey: (name) =>
      `Refused (${name}): idempotency_key has a wrong form — k_ and 22 base64url characters (16 random bytes) are needed. The field may be left out: the bridge sets its own key. Nothing was sent.`,
    conflictingPairs: () =>
      `Refused (${tool("oracle")}): fields of both pairs came — intention/text and why/what — and the pairs do not match. Keep one full pair. Nothing was sent.`,
    noServer: () =>
      `Refused (${tool("oracle")}): the server does not offer the Oracle, and it does not run on this machine. Nothing was sent or written; a retry will not help — tell your human.`,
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
    guardHiddenSkill: () =>
      `This method is unavailable in this session. Load the Verstak skill and use ${tool("oracle")} for knowledge.`,
    graphOnlyNoCollab: () => ` [Graph only: do not read cases or call ${tool("collab")}]`,
    refuseMediatorCycle: (chain) =>
      `MEDIATOR CIRCUIT BREAKER: cross-mediator recursion stopped (${chain}) — re-entering a visited mediator or exceeding one cross-mediator hop is forbidden.`,
    directToolsUnlockedNote: () =>
      `This session is switched to direct graph and case tools (${tool("orient")}, ${tool("look")}, ${tool("case")}, etc.): load the \`${PRODUCT}\` skill and read references/direct.md, they spend no built-in balance. If they are not in your tool list, the harness has not reread it: tell the human to restart the session.`,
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
