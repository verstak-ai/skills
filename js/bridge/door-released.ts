import { type Socket } from "node:net";

import { type Frame } from "../shared/channel.ts";
import { deliveryKeys, type Marks } from "../shared/seen.ts";
import { frameId } from "../shared/wake.ts";
import { stampHints } from "./hints.ts";
import { cutFor, giveOut } from "./ordergate.ts";
import { log } from "./streams.ts";

type Entry = { raw: string; frame: Frame | null };

export function unmarkedMessages(
  entries: Entry[],
  excluded: ReadonlySet<string>,
  marks: Marks,
  door: { key: string; closed: boolean },
): { raw: string; frame: Frame }[] {
  const ids = new Set<string>();
  return entries.filter((entry): entry is { raw: string; frame: Frame } => {
    if (entry.frame?.type !== "message") return false;
    const id = frameId(entry);
    if (ids.has(id) || excluded.has(id) || marks(id) || cutFor(door, entry.frame)) return false;
    ids.add(id);
    return true;
  });
}

export class ReleasedFrames {
  private pending: Entry[] = [];
  private readonly clients: Set<Socket>;
  private readonly attaching: Set<Socket>;
  private readonly marks: Marks;
  private readonly door: { key: string; closed: boolean };
  constructor(
    clients: Set<Socket>,
    attaching: Set<Socket>,
    marks: Marks,
    door: { key: string; closed: boolean },
  ) {
    this.clients = clients;
    this.attaching = attaching;
    this.marks = marks;
    this.door = door;
  }

  give(entries: Entry[]): void {
    const ids = new Set(this.read().map(frameId));
    const fresh = entries.filter((entry) => {
      const id = frameId(entry);
      if (ids.has(id) || this.marks(id) || cutFor(this.door, entry.frame)) return false;
      ids.add(id);
      return true;
    });
    this.pending.push(...fresh);
    if (this.pending.length > 200) {
      const dropped = this.pending.length - 200;
      this.pending.splice(0, dropped);
      log(`released frame debt at ${this.door.key}: dropped ${dropped} oldest frames`);
    }
    for (const client of this.clients) {
      if (this.attaching.has(client)) continue;
      for (const entry of fresh) {
        const send = (): void => {
          if (
            !this.clients.has(client) ||
            this.attaching.has(client) ||
            this.marks(frameId(entry)) ||
            cutFor(this.door, entry.frame)
          )
            return;
          client.write(
            JSON.stringify(
              stampHints({ kind: "frame", ...entry, marks: deliveryKeys(entry.frame) }),
            ) + "\n",
          );
        };
        if (!giveOut(this.door, entry.frame, send)) send();
      }
    }
  }

  read(): Entry[] {
    this.pending = this.pending.filter((entry) => !this.marks(frameId(entry)));
    return [...this.pending];
  }

  clear(): number {
    const n = this.pending.length;
    this.pending = [];
    return n;
  }
}
