// Frame stamp before the frame leaves the bridge (graph @nks/nks-dev, node #4234).
// No read-ahead of frame bodies: the socket delivers them whole or not at all
// (graph @nks/nks-dev, node #5207); a real break arrives as invalid JSON and never reaches
// body parsing. The frame's body_chars is the serialized size, not a checksum.
import { classifyOrigin, type Frame } from "../shared/channel.ts";
import { collabMark } from "../shared/frame-door.ts";
import { cardFrame } from "../shared/open-cards.ts";
import { collabOnly } from "./capabilities.ts";
import { state } from "./transport.ts";

/**
 * The bridge stamps the speaker: only it knows its standing's role — and whether its session
 * shows the secretary in place of the case tools a frame's hints name (#14848).
 */
export function stampOrigin(frame: Frame | null): Frame | null {
  frame = cardFrame(frame);
  if (!frame || frame.type !== "message") return frame;
  const origin = classifyOrigin(frame, state.standing?.karta);
  return { ...frame, origin, ...collabMark(collabOnly()) };
}
