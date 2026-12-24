// The stages of work a record for agents may name (graph @nks/nks-dev, node #14574): one closed
// list for every graph, held by the delivery. A record without a stage is for the whole work.
export const STAGES = [
  "start",
  "branch",
  "edit",
  "push",
  "merge",
  "human",
  "subagent",
  "verify",
  "finish",
] as const;

export type Stage = (typeof STAGES)[number];

/** The mark every record for agents carries, and its former words read as the same (#14597). */
export const AGENTS_SLICE = "agents";
export const FORMER_AGENTS_SLICES: readonly string[] = ["ways"];
export const FORMER_VERIFY_SLICE = "reality";

/**
 * How a step-by-step way (a kriya) rides the start: its whole body or its name and number. The
 * owner's choice is open (case №6873 [13]) — this line is the only place that holds it.
 */
export const START_KRIYA: "body" | "name" = "body";
