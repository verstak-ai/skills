// Socket holder wiring for hold.ts (graph @nks/nks-dev, nodes #4233, #15447).
import type { HoldOptions } from "../shared/channel.ts";
import { bindAll } from "../shared/scope.ts";
import { seatLeft } from "./bbcaller.ts";
import { stampOrigin } from "./complete.ts";
import { commitDiskResume, type DiskResumeAttempt, resumeHoldHooks } from "./disk-resume.ts";
import type { ChannelEvent, Door } from "./door.ts";
import { notify } from "./doorout.ts";
import { sayNote, takeSpool } from "./handoff.ts";
import { confirmBinding } from "./hold-binding.ts";
import { channelSession, dropOwnHoldRecord } from "./holdrecord.ts";
import { drainWhenFree, E, type Frame, H, returnEnded } from "./holdstate.ts";
import { deadWord, holdWords } from "./holdwords.ts";
import { routeNamed, withSeatRealm } from "./lifeseat.ts";
import { holdChannel } from "./muxhold.ts";
import { learnFromHello, type Place, strayOf } from "./places.ts";
import { standingLog } from "./store.ts";
import { log } from "./streams.ts";
import { commitTransferArrival, type TransferArrivalAttempt } from "./transfer-arrival.ts";
import { state } from "./transport.ts";

export interface OpenDeps {
  doors: () => Door[];
  held: () => Place | null;
  broadcast: (ev: ChannelEvent) => void;
  expectHello: () => void;
  deliverTo: (d: Door, raw: string, frame: Frame | null, full: Frame | null) => void;
  releaseStanding: (reason: string, forget?: boolean) => void;
  forgetSeat: (reason: string) => void;
  releasedAsOwn: (what: string) => boolean;
}

export function openHolder(
  url: string,
  key: string,
  deps: OpenDeps,
  resume?: DiskResumeAttempt | TransferArrivalAttempt,
): void {
  const diskResume = resume?.kind === "disk-resume" ? resume : undefined;
  const transfer = resume?.kind === "transfer-arrival" ? resume : undefined;
  H.holder = holdChannel(
    bindAll<HoldOptions>({
      url,
      main: () => H.door?.standingId,
      sessionId: () => channelSession(),
      ...resumeHoldHooks(diskResume, (code) => {
        log(`disk resume refused for ${key}: ${code}`);
        deps.releaseStanding(holdWords().resumeFailed(), false);
      }),
      confirmHello: (hello, session) => {
        if (diskResume && !diskResume.completed)
          return commitDiskResume(diskResume, url, hello, session ?? null);
        if (transfer && !transfer.completed) {
          const ok = commitTransferArrival(transfer, url, hello, session ?? null);
          if (!ok) {
            transfer.refused = "unconfirmed_channel_transfer";
            log(`transfer arrival hello mismatch for ${key}`);
            queueMicrotask(() => deps.releaseStanding(holdWords().resumeFailed(), false));
          }
          return ok;
        }
        if (!confirmBinding(key, url, hello, session)) return false;
        // The hello names every seat: those beside are bound to a new address of the channel by it too.
        for (const d of deps.doors()) if (d.key !== key) confirmBinding(d.key, url, hello, session);
        return true;
      },
      onDropped: deps.expectHello,
      // A seat beside comes back after the main one: its frame waits for that, not refused (#7602).
      settled: (frame) => {
        const primary = deps.held();
        return primary && strayOf(frame, primary) ? returnEnded() : undefined;
      },
      onFrame: function onFrame(raw, frame) {
        const full = stampOrigin(frame);
        if (full?.type === "life_check") return E.life?.(full);
        if (full?.type === "standing_ended") return E.stop?.(key, 0, "", full);
        if (E.order?.(url, full)) return;
        const primary = deps.held();
        if (!primary) {
          if (!H.door || (full?.type === "message" && H.door.standingId !== full.to_standing_id))
            return false;
          return deps.deliverTo(H.door, raw, frame, full);
        }
        if (full?.type === "hello") learnFromHello(full, primary);
        const { door: d, note } = routeNamed(full?.type === "hello" ? null : full, primary);
        if (!d) {
          // A seat beside may still come back (#7602): its frame waits. Otherwise the frame has no seat
          // here — said once and confirmed, so the seats held go on hearing (#15406).
          if (note && H.spoolHeld > 0) return false;
          if (note) sayNote(note, primary);
          return true;
        }
        if (note) {
          log(note);
          d.broadcast({ kind: "note", text: note });
        }
        deps.deliverTo(d, raw, frame, withSeatRealm(full, d, primary));
        E.pulse?.(full?.type === "hello" ? "hello" : "frame");
        if (full?.type === "hello") drainWhenFree(() => takeSpool(key, deps.held, onFrame));
      },
      onEvicted: (code) => {
        standingLog(`evicted ${key}: close ${code}`);
        Object.assign(H, { evictedKey: key, hello: null });
        for (const d of deps.doors()) seatLeft(d.address);
        dropOwnHoldRecord(key, url);
        E.next?.(key, url, code);
      },
      onStopped: (code, reason) => {
        if (deps.releasedAsOwn(`close ${code}`)) return;
        if (E.stop) E.stop(key, code, reason);
        else deps.forgetSeat(`close ${code}`);
      },
      onDeadToken: (code) => {
        if (H.resuming > 0) {
          log(`hold record for ${key} is dead at the platform (close ${code}) — dropped`);
          deps.releaseStanding(holdWords().resumeFailed(), true);
          return;
        }
        const text = deadWord(code);
        log(text);
        standingLog(`dead ${key}: close ${code}`);
        const ev: ChannelEvent = { kind: "dead", code, text };
        deps.broadcast(ev);
        notify("error", ev);
        Object.assign(H, { deafKey: key, deadPlaces: [...state.places] });
        deps.releaseStanding(holdWords().tokenDead(), true);
      },
      onServiceAlive: (version) => {
        const text = holdWords().alive(version);
        log(text);
        const ev: ChannelEvent = { kind: "alive", version, text };
        deps.broadcast(ev);
        notify("warning", ev);
      },
      onNote: (text) => {
        log(text);
        deps.broadcast({ kind: "note", text });
      },
      onHung: (text) => {
        log(text);
        deps.broadcast({ kind: "note", text });
        notify("warning", { kind: "note", text });
      },
    }),
  );
}
