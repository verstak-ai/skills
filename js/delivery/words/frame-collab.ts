// The hints of a raw frame for a narrow session (graph @nks/nks-dev, node #14848): the case and channel
// tools are hidden from it and the case secretary is open — the same address and record number, the
// request in words in `what`. An ordinary session's hints are in frame-text.ts, frame-layout.ts, rooms.ts.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

export interface FrameCollabWords {
  myCases: () => string;
  /** where — the arguments of the case's address: `realm="…", room="…"`. */
  caseHistory: (where: string, since: number | string) => string;
  /** The reading hint under the line of the unaddressed: the line itself names the case and since. */
  background: () => string;
  closingMay: (where: string, entryId: string) => string;
  directWordReply: (realm: string, karta: string, standing: string, id: string) => string;
}

export const FRAME_COLLAB: Readonly<Record<Lang, FrameCollabWords>> = {
  en: {
    myCases: () => `${tool("collab")}(what="show my cases and what is new in them")`,
    caseHistory: (where, since) =>
      `${tool("collab")}(${where}, what="read the case records after [${since}]")`,
    background: () => `${tool("collab")}(room, what="read the case records after [since]")`,
    closingMay: (where, entryId) =>
      `you may object — ${tool("collab")}(${where}, what="object to the closing proposal [${entryId}]: …")`,
    directWordReply: (realm, karta, standing, id) =>
      `reply: ${tool("collab")}(realm="${realm}", what="send a message over the channel to the seat ${standing} of role #${karta} in reply to ${id}: …")`,
  },
};
