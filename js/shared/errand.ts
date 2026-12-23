// What the envelope says to the seat that gave the work (graph @nks/nks-dev, #14554 A, B): the
// outcome of an errand taken from its card, and a case all others have left. Both are marks of
// the server; without them the record stays another's line, counted.
import { obj, type Rec, seatIs, str } from "./room-fields.ts";

/** Number of my card whose taken work this line ends with ok or bad; "" — not mine, or no end. */
export function errandOf(frame: Rec): string {
  const errand = obj(frame.errand);
  const line = obj(frame.line);
  if (line.kind !== "progress" || !/^(ok|bad)$/.test(str(line.verdict))) return "";
  return seatIs(frame, errand.asker) === true ? str(errand.ask) : "";
}

/** The one who left was the last but me, the case's lead. */
export const leftToMe = (frame: Rec): boolean =>
  frame.event_kind === "room.left" && seatIs(frame, frame.left_alone) === true;
