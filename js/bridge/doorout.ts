// The way out of a door toward its clients (graph @nks/nks-dev, nodes #7519, #8223, #12982): the door's
// local clients (watchdogs) and the notification client (pi, OpenCode). A batch a door's timer
// fires — stale, wake (backlog), a watchdog's room batch — passes the same gate as a live frame
// (ordergate.ts giveOut); under `--capabilities secretary`, incoming work frames pass through the
// agent-secretary's inbound triage filter before entering the main session.
import { LOGGERS } from "../delivery/index.ts";
import { isGraphInbox } from "../shared/graph-inbox.ts";
import { deliveryKeys, noteSeen } from "../shared/seen.ts";
import { type ChannelEvent, type Door } from "./door.ts";
import { stampHints } from "./hints.ts";
import { type Frame, H } from "./holdstate.ts";
import { giveOut } from "./ordergate.ts";
import { enqueueSecretaryInbound, shouldFilterThroughSecretary } from "./secretary-inbound.ts";
import { emit } from "./streams.ts";

function rawNotify(level: "info" | "warning" | "error", data: ChannelEvent): void {
  emit({
    jsonrpc: "2.0",
    method: "notifications/message",
    // A wake takes the session's missed hints open now (hints.ts).
    params: { level, logger: LOGGERS.channel, data: stampHints(data) },
  });
}

export function notify(level: "info" | "warning" | "error", data: ChannelEvent): void {
  if (level === "info" && shouldFilterThroughSecretary(data)) {
    enqueueSecretaryInbound(data, (mediated) => rawNotify(level, mediated));
    return;
  }
  rawNotify(level, data);
}

/** An event of another graph's place carries its key so the notification client knows whose it is (#5838). */
export const keyed = (d: Door, ev: ChannelEvent): ChannelEvent =>
  d === H.door ? ev : { ...ev, key: d.key };

/** Delivery metadata belongs to this local door, never to fields of the server frame. */
export function frameEvent(raw: string, frame: Frame | null, seen: string): ChannelEvent {
  return {
    kind: "frame",
    raw,
    frame,
    ...(isGraphInbox(frame) ? { seen, marks: deliveryKeys(frame) } : {}),
  };
}

/**
 * A batch the door's timer fires, through the gate: `marks` — its frames marked seen as it goes
 * (the notification is the delivery), `doors` — to the door's local clients too. `carried` —
 * every frame the batch stands for, those it only counts too: held at a daemon handover, they
 * all go to the spool, and the successor builds the same batch.
 */
export const batchOut =
  (d: Door, marks: boolean, doors: boolean) =>
  (ev: ChannelEvent, carried?: Frame[]): void => {
    const give = (): void => {
      if (marks) for (const k of ev.marks ?? []) noteSeen(d.seenPath, k, d.seen);
      if (doors) d.broadcast(ev);
      notify("info", keyed(d, ev));
    };
    const raws = ev.raw ? [ev.raw] : (carried ?? ev.frames ?? []).map((f) => JSON.stringify(f));
    if (!giveOut(d, null, give, raws, true)) give();
  };
