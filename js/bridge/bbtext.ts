// What the bridge's own tell says in a BB thread (graph @nks/nks-dev, #14772, #13681): BB shows
// the whole message as the human's, and `bb thread tell` has no part for the agent alone — so
// the records of one case go as one line, the caption and the call that reads them. The line is
// taken only where this session shows every tool the call names: a profile or a tool set that
// hides it gets the records whole, for all that they weigh. What no call reads back (a word
// outside a case, a platform wake-up, a line with no frame) goes whole.
import { oneCasePointer } from "../shared/frame-text.ts";
import { type WakeParts, wakePartsCaption, wakePartsText } from "../shared/wakeparts.ts";
import { hiddenToolsIn } from "./mediator-hidden.ts";

export function tellText(parts: readonly WakeParts[]): string {
  const pointer = parts.some((p) => p.raw.length)
    ? null
    : oneCasePointer(parts.flatMap((p) => p.frames));
  const line = pointer && !hiddenToolsIn(pointer).length;
  return line ? `${wakePartsCaption(parts)} · ${pointer}` : wakePartsText(parts);
}
