// Words that give the records for agents by the stage of work (graph @nks/nks-dev, nodes #14574,
// #14597): the head names the stage, a record goes whole, the rest waits for the bridge's next word.
import type { Lang } from "../lang.ts";
import { HOME_BRIDGE_FILE, HOME_DIR } from "../product.ts";
import { tool } from "../protocol.ts";
import type { Stage } from "../stages.ts";

export interface AgentRecordsWords {
  /** The start of every word that gives records: by it the block is found in the answer of taking a seat. */
  mark: () => string;
  head: (stage: Stage, n: number) => string;
  /** Records of a personal graph: they are not carried into what is shared. */
  personal: () => string;
  /** Stages ahead that have records: a missed recognition is no longer mute (#14820). */
  ahead: (stages: string, read: string) => string;
  aheadStage: (stage: Stage, n: number) => string;
  /** How to read them oneself: the folder's holon, the holons above, the personal graph; a session without graph tools. */
  readSelf: (realm: string, holon: string, stage: Stage) => string;
  readAbove: (holons: string) => string;
  readMind: (realm: string) => string;
  readNarrow: () => string;
  /** What did not fit the answer's limit: it comes with the next word. */
  left: (n: number) => string;
  /** A record longer than the widest word: it is not cut, it is named. */
  tooLong: (node: string, kb: string) => string;
  /** The first call of the stage was not made: read and repeat. */
  halted: () => string;
  /** The records of the edit come after it. */
  after: () => string;
  /** The harness cannot stop a call: the word came after the action. */
  late: () => string;
  /** Sources the graph did not give: the bridge reads them for its next word. */
  unread: (holons: string, mind: boolean) => string;
  /** The bridge did not answer the plugin's question about the start rules: older than it, or silent. */
  noAnswer: () => string;
  /** The human has no mind graph of their own: the door starts one at the start. */
  absent: () => string;
  /** The start rules were already given to this session. */
  repeated: () => string;
}

const EN: Record<Stage, string> = {
  start: "session start",
  branch: "creating a branch or a work tree",
  edit: "editing files",
  push: "pushing and opening a PR",
  merge: "merging and releasing",
  human: "a question or a message to a human",
  subagent: "launching a subagent",
  verify: "checking what was done",
  finish: "end of the work",
};

/** The call by which an agent reads a stage's records itself. */
const search = (realm: string, holon: string, stage: Stage): string =>
  `${tool("search")}(realm="${realm}", q="", context_holon="${holon}", attrs_filter="slice:agents;stage:${stage}")`;

export const AGENT_RECORDS: Readonly<Record<Lang, AgentRecordsWords>> = {
  en: {
    mark: () => "Verstak · rules",
    head: (stage, n) => `Verstak · rules of the stage: ${EN[stage]} (${n}).`,
    personal: () =>
      "Next — your human's personal rules: they rank below the project's and never go into briefs, PRs, the project's graph or commits.",
    ahead: (stages, read) =>
      `Verstak · rules stand for other stages too: ${stages}. The bridge brings them with the first such action. If it did not — ${read}.`,
    aheadStage: (stage, n) => `${stage} — ${EN[stage]} (${n})`,
    readSelf: (realm, holon, stage) =>
      `find them yourself: ${search(realm, holon, stage)} — the search gives the numbers, read the text of each record whole with ${tool("look")}`,
    readAbove: (holons) => `the same for the holons ${holons}`,
    readMind: (realm) => `the personal ones — realm="${realm}" without context_holon`,
    readNarrow: () => `ask ${tool("oracle")} for the rules of that stage`,
    left: (n) => `More records of this stage: ${n} — they come with the bridge's next word.`,
    tooLong: (node, kb) =>
      `The text of this rule (${kb} KB) is longer than an answer of the bridge and is not given here: read the node ${node} whole before the work.`,
    halted: () =>
      "The call was not made: read the rules above and repeat it. It will pass next time.",
    after: () => "The edit is already made: check it against the rules above.",
    late: () =>
      "The action is already done: check it against the rules above and mend what differs.",
    unread: (holons, mind) =>
      `Verstak · rules not read: ${[holons && `holon ${holons}`, mind && "the human's own graph"].filter(Boolean).join(", ")} — the bridge reads them for its next word; the work goes on without them.`,
    noAnswer: () =>
      `Verstak: the bridge gave no rules of the project and the human. Tell the human: the bridge is probably older than the plugin — an update (\`node ~/${HOME_DIR}/${HOME_BRIDGE_FILE} update\`) and a restart of the session are needed. Until then read the project's rules in the graph yourself: the records marked \`slice:agents\` in the \`holon\` of \`.verstak.yaml\`.`,
    absent: () =>
      "Verstak · rules of the human: personal memory is not ready (no own mind graph) — no personal rules.",
    repeated: () =>
      "Verstak · rules of the start were given above in this session. After a context compaction they come again by themselves.",
  },
};
