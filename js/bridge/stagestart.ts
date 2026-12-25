// The start's rules (graph @nks/nks-dev, nodes #9817, #14597): with the stand's answer, or at once
// into the system of a harness whose half asks for them. What the graph did not give is said, and
// comes with a later answer; a repeat stand says one line.
import { AGENT_RECORDS } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { CFG } from "./config.ts";
import { countOf } from "./stagecount.ts";
import { type Asked, wordOf } from "./stageword.ts";

/** A cold start reads every record of the folder, the graph and the human. */
const START_MS = 10_000;

export async function startLines(o: Omit<Asked, "stage"> = {}): Promise<string[]> {
  const W = words(AGENT_RECORDS);
  const before = countOf(o.child).started;
  const got = await wordOf({ waitMs: START_MS, ...o, stage: "start" });
  return [
    ...(got.word ? [got.word.text] : before && !got.unread ? [W.repeated()] : []),
    ...(got.unread
      ? [W.unread(got.unread.holons.map((h) => `#${h}`).join(", "), got.unread.mind)]
      : []),
    ...(got.absent && !CFG.satellite && !before ? [W.absent()] : []),
  ];
}
