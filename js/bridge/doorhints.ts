// A door client's word on the missed hints (graph @nks/nks-dev, node #6751; review of case №973):
// the door asks an attaching client at once (`asks`) — an earlier client never answers, and a door
// of an earlier bridge never asks, so neither writes a line the other leaves unread. A client that
// says it shows the block makes the session's wake one that can carry the hints (hintsink.ts);
// once it showed a block in a text that opened a turn it acks its seal — local, to this door.
import { type Socket } from "node:net";

import { shownIn, takesHints } from "../shared/hints.ts";
import { bindScope } from "../shared/scope.ts";
import type { ChannelEvent } from "./door.ts";
import { ackHints } from "./hints.ts";

export class HintAsks {
  /** Clients that said they close their wakes with the missed hints. */
  readonly clients = new Set<Socket>();

  /** The client's own lines: its word that it shows the block, its acks of what it showed. */
  listen(sock: Socket): void {
    let said = "";
    sock.on(
      "data",
      bindScope((c: Buffer) => {
        const lines = (said + c.toString("utf8")).split("\n");
        said = lines.pop()?.slice(-4096) ?? "";
        if (sock.destroyed) return;
        if (lines.some(takesHints)) this.clients.add(sock);
        for (const l of lines) {
          const seal = shownIn(l);
          if (seal) ackHints(seal);
        }
      }),
    );
  }

  /** Asks the client whether it shows the block. */
  ask(sock: Socket): void {
    sock.write(JSON.stringify({ kind: "asks", hintsAsked: true } satisfies ChannelEvent) + "\n");
  }

  gone(sock: Socket): void {
    this.clients.delete(sock);
  }

  clear(): void {
    this.clients.clear();
  }
}
