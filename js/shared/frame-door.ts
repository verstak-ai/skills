// Which tools a frame's hints may name (graph @nks/nks-dev, node #14848). Only the bridge knows
// what its session shows, while the text is laid out by whoever hands it over — a watchdog, a
// plugin, the BB pump — so the bridge marks each frame and the mark travels with it.
import { COLLAB_KEY, FRAME_COLLAB, type FrameCollabWords } from "../delivery/index.ts";
import type { Frame } from "./channel.ts";
import { words } from "./lang.ts";

/** The mark a narrow session's bridge lays on a frame (bridge/complete.ts). */
export const collabMark = (narrow: boolean): Partial<Frame> =>
  narrow ? { [COLLAB_KEY]: true } : {};

/** The hints for a session that shows the secretary in place of the case tools; null — the raw ones. */
export const collabWords = (frames: readonly Frame[]): FrameCollabWords | null =>
  frames.some((f) => f[COLLAB_KEY] === true) ? words(FRAME_COLLAB) : null;

/** A case's address as call arguments; `room` — already a quoted string. */
export const caseWhere = (realm: string, room: string): string =>
  `${realm ? `realm=${JSON.stringify(realm)}, ` : ""}room=${room}`;
