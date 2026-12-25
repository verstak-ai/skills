// The line of the start that names the other stages with records (graph @nks/nks-dev, nodes #14820,
// #14692): an action the bridge does not recognise brings no word, and the agent still knows from
// the start that there is a rule and how to read it. Told from the records read already.
import { AGENT_RECORDS } from "../delivery/index.ts";
import { type Stage, STAGES } from "../delivery/stages.ts";
import type { AgentRecord } from "./agentrecords.ts";
import type { Source } from "./agentstore.ts";
import { words } from "./lang.ts";

/** What a stage's pick came to: how many records it has, and those of the stages still ahead. */
export interface Picked {
  all: number;
  ahead: AgentRecord[];
  sources: Source[];
}

/** The records of the stages this harness tells; the verifier reads its own, the start is given now. */
export const aheadOf = (all: readonly AgentRecord[], can: ReadonlySet<Stage>): AgentRecord[] =>
  all.filter(
    (r) => r.stage !== null && r.stage !== "start" && r.stage !== "verify" && can.has(r.stage),
  );

/** null — no stage ahead has a record. `narrow` — a session without the graph's own tools. */
export function aheadLine(p: Picked, narrow: boolean): string | null {
  const stages = STAGES.flatMap((s): [Stage, number][] => {
    const n = p.ahead.filter((r) => r.stage === s).length;
    return n ? [[s, n]] : [];
  });
  if (!stages.length) return null;
  const W = words(AGENT_RECORDS);
  const mind = p.sources.find((s) => s.kind === "mind")?.realm;
  const project = p.sources.filter((s) => s.kind !== "mind");
  // The folder's own holon stands first, then those above it and the standards.
  const [own = "", ...above] = project.flatMap((s) =>
    s.holon ? [`#${s.holon.replace(/^#/, "")}`] : [],
  );
  const read = [
    W.readSelf(project[0]?.realm ?? "", own, stages[0][0]),
    ...(above.length ? [W.readAbove(above.join(", "))] : []),
    ...(mind && p.ahead.some((r) => r.realm === mind) ? [W.readMind(mind)] : []),
  ];
  const named = stages.map(([s, n]) => W.aheadStage(s, n)).join("; ");
  return W.ahead(named, narrow ? W.readNarrow() : read.join("; "));
}
