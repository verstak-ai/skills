// The human's machines in the personal graph (graph @nks/nks-dev, nodes #14832, #14836): a holon with
// kind=machine and host; a record lying in it is true on that machine only. A machine that is gone
// stands in the past, and its records are brought nowhere.
import { attrsOf } from "./agentrecords.ts";

/** A row of a search: the number, the version, whether the node is inactive. */
export type Listed = [seq: string, version: number, gone: boolean];

export interface MachineReads {
  /** Every holon of a machine, those let go too; a refusal throws. */
  holons: () => Promise<Listed[]>;
  /** The card of a node; a refusal throws. */
  card: (seq: string) => Promise<string>;
  /** The records for agents in the holon with its parts. */
  records: (holon: string) => Promise<string[]>;
}

/** The record's number — the names of its machines; an empty name is a machine that is gone. */
export type Machines = Map<string, string[]>;

export async function readMachines(reads: MachineReads): Promise<Machines> {
  const out: Machines = new Map();
  for (const [holon, , gone] of await reads.holons()) {
    let host = "";
    if (!gone) {
      const attrs = attrsOf(await reads.card(holon));
      // The search named it by its kind: a card without one ended before its attributes.
      if (!attrs?.kind) throw new Error(`the card of machine #${holon} is cut short`);
      if (!attrs.host) continue;
      host = attrs.host;
    }
    for (const seq of await reads.records(holon)) out.set(seq, [...(out.get(seq) ?? []), host]);
  }
  return out;
}
