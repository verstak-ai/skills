// The context recovery gate (the core's bridge/context-gate.ts): after an observed fill collapse
// a write is refused until the door is loaded again, or the reread is confirmed on the seat.
// Kept apart from words/: the core reads two of its words as strings.
import type { Lang } from "./lang.ts";
import { BRIDGE_SKILL } from "./product.ts";
import { tool } from "./protocol.ts";

/** The door skill: loading it alone releases the recovery mark after a context collapse. */
export const CONTEXT_DOOR = BRIDGE_SKILL;

export interface ContextGateWords {
  /** A write refused while the recovery mark stands. */
  refused: string;
  /** A call refused in narrow mediator mode while the recovery mark stands. */
  narrowRefused: string;
  /** The explicit confirmation accepted. */
  confirmed: string;
  /** The description of verstak_stand's context_restored parameter. */
  field: string;
  /** The mark could not be saved or read: a write stays refused. */
  storage: (why: string) => string;
  /** A confirmation whose realm the bridge could not link to its seat's graph without reading the graph list. */
  alias: (given: string, canon: string) => string;
  /** A confirmation carrying parameters besides realm and context_restored. */
  extra: (keys: string) => string;
}

export const CONTEXT_GATE: Readonly<Record<Lang, ContextGateWords>> = {
  en: {
    refused:
      "Context may have been compacted (the context fill dropped by half or more). The write was not sent; reads stay available. " +
      "Reread the verstak skill and the role's methods, then confirm the reread explicitly: " +
      `${tool("stand")}(realm=<your graph>, context_restored=true). Then repeat the write.`,
    narrowRefused:
      "Context may have been compacted (the context fill dropped by half or more). The call was not sent. " +
      "Load the verstak skill and read methods/oracle.md and methods/work.md, then retry. " +
      `If loading is not observable, confirm the reread explicitly: ${tool("stand")}(realm=<your graph>, context_restored=true).`,
    confirmed:
      "The reread is confirmed for this seat and this recovery generation; writes are allowed again.",
    field:
      "Confirm explicitly that the verstak skill and the role's methods were reread after a context collapse. " +
      "Only on the seat you already hold; local to the bridge — no register, no new seat.",
    alias: (given, canon) =>
      `Confirmation not accepted: the bridge did not link the address "${given}" to its seat's graph (${canon}) without reading the graph list, and the gate reads no list. The write was not sent. Repeat with the full address: ${tool("stand")}(realm="${canon}", context_restored=true).`,
    storage: (why) =>
      `The context recovery mark could not be saved or read: ${why}. The write was not sent; reads stay available. A storage failure does not confirm the reread.`,
    extra: (keys) =>
      `Confirmation refused: extra parameters ${keys}. Remove them and retry; update status in a separate call.`,
  },
};
