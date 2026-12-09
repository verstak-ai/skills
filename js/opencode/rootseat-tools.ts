// Lifetime of service root seats: cancellation keeps only an in-flight bridge until revoke.
import { readFileSync } from "node:fs";

import { LOGGERS, PLUGIN, RETURN_GATE, ROOT_SEAT, SPAWNED_FOR, tool } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { holdFilePathOf } from "../shared/standings.ts";
import { readsOnly } from "../shared/toolreads.ts";
import type { Hold } from "./archive.ts";
import { textOf } from "./bridge-io.ts";
import { foreign } from "./holder.ts";
import { writeLostMarker } from "./marker.ts";
import { type EndEvent, type PutDown, putDown } from "./putdown.ts";
import type { Home } from "./records.ts";
import { seatBy, type SeatDoors } from "./rootseat-by.ts";
import { asSatellite, heldPlace, type Place, standsBy } from "./satellite.ts";
import type { Slot } from "./slot.ts";
import { seatClaim } from "./twins.ts";

interface Doors extends Pick<
  SeatDoors,
  "slotFor" | "awaitReady" | "callThrough" | "modelOf" | "resumeDeferred"
> {
  stopped(): boolean;
  closed?(session: string): boolean;
  slots: Map<string, Slot>;
  authDir(): string;
  forgot(session: string): void;
  stood(slot: Slot): void;
  failed(word: string): void;
  held(session: string, slot: Slot): void;
  claiming(session: string): boolean;
  /** The folder the session moved to while its seat was standing here; null — it is here (moves.ts). */
  movedTo(session: string): Home | null;
  /** The stood seat goes to that folder's instance: a marker tagged for it, taken at once if it is live. */
  hand(session: string, slot: Slot, to: Home): void;
}

export const explicitHeld = (slot: Slot) => ({
  logger: LOGGERS.channel,
  data: { kind: "held", key: slot.key, automatic: false },
});

/** One service seating of a session from its start to its end (rootseat-by.ts `seatBy`). */
type Life = {
  cancelled: () => boolean;
  slot?: Slot;
  cancelledHere: boolean;
  failure?: string;
  onWire?: boolean;
  fresh?: boolean;
  returned?: boolean;
  owned?: { key: string; place: Place };
  explicit?: Promise<void>;
  closing?: Promise<void>;
  adopted?: boolean;
  foreign?: boolean;
  /** The seating is over: the root is released to other instances of the process (twins.ts). */
  over?: () => void;
  withdraw?: () => void;
};

export function createSeatLife(d: Doors) {
  const deleted = new Set<string>();
  // A launcher's archived run (archive.ts, #11657): it reads the graph, never seats, writes nothing.
  const readers = new Set<string>();
  const attempts = new Map<string, Life>();
  const epochs = new Map<string, number>();
  let awaying: Promise<void> = Promise.resolve();
  const cancelled = (s: string) =>
    d.stopped() ||
    deleted.has(s) ||
    readers.has(s) ||
    attempts.get(s)?.cancelledHere === true ||
    attempts.get(s)?.cancelled() === true;
  const recorded = (slot: Slot, session: string) => {
    if (!slot.key) return null;
    try {
      const rec = JSON.parse(readFileSync(holdFilePathOf(d.authDir(), slot.key), "utf8"));
      return rec.session === session &&
        rec.key === slot.key &&
        typeof rec.realm === "string" &&
        typeof rec.name === "string"
        ? { name: rec.name, karta: String(rec.karta), realm: rec.realm }
        : null;
    } catch {
      return null;
    }
  };
  const cancel = (s: string) => {
    deleted.add(s);
    const a = attempts.get(s);
    if (a) a.cancelledHere = true;
  };
  const drop = (s: string, slot: Slot) => {
    d.forgot(s);
    if (d.slots.get(s) === slot) d.slots.delete(s);
  };
  /**
   * The session moved to another folder while its seat was standing here: the seat is not
   * dropped — it goes to that folder's instance as on a settled move (moves.ts), under the name
   * it stood (#11463). The announced absence keeps the record; the marker names the seat by its key.
   */
  async function hand(s: string, slot: Slot, to: Home, a: Life | undefined): Promise<void> {
    slot.ownStop = true;
    let finished = () => {};
    if (a)
      a.closing = new Promise<void>((r) => {
        finished = r;
      });
    try {
      await putDown(slot, "away");
      if (slot.session) d.hand(s, slot, to);
    } finally {
      slot.bridge.stop();
      drop(s, slot);
      finished();
    }
  }
  return {
    /** With the call's `name`: a launcher's archived run only reads (#11657). */
    guard(s: string, service = false, name?: string, args: Record<string, unknown> = {}) {
      if (deleted.has(s) || (d.stopped() && d.closed?.(s)))
        throw new Error(words(ROOT_SEAT).cancelled());
      // Instance teardown is an absence, not the session's stop (graph @nks/nks-dev, node #12860).
      // The retired instance cannot know the daemon's queue position: retry after one second.
      if (d.stopped()) throw new Error(words(RETURN_GATE).returning(1));
      if (service && cancelled(s)) throw new Error(words(ROOT_SEAT).cancelled());
      if (name !== undefined && readers.has(s) && !readsOnly(name, args, true))
        throw new Error(words(ROOT_SEAT).archivedReads());
    },
    /** What an archived session's calls may do (archive.ts), set before anything was seated for it. */
    hold(s: string, how: Hold) {
      if (how === "closed") return cancel(s);
      deleted.delete(s); // an archive's end is no more (#11476)
      if (how === "reads") readers.add(s);
      else readers.delete(s);
    },
    reader: (s: string) => readers.has(s),
    epoch: (s: string) => epochs.get(s) ?? 0,
    async explicit<T>(
      s: string,
      name: string,
      args: Record<string, unknown>,
      work: () => Promise<T>,
    ): Promise<T> {
      const taking = standsBy(name, args) && (name !== tool("stand") || !asSatellite(args, null));
      if (taking) await attempts.get(s)?.closing;
      const a = taking ? attempts.get(s) : undefined;
      let finish = () => {};
      if (a) {
        a.cancelledHere = true;
        const done = new Promise<void>((r) => {
          finish = r;
        });
        a.explicit = Promise.all([a.explicit, done]).then(() => {});
      }
      try {
        return await work();
      } finally {
        finish();
      }
    },
    answer(
      slot: Slot,
      name: string,
      result: unknown,
      service: boolean,
      taking: boolean,
      s: string,
      epoch: number,
    ) {
      const r = result as {
        isError?: boolean;
        structuredContent?: {
          provisional?: unknown;
          key?: unknown;
          place?: Partial<Place>;
          fresh?: unknown;
        };
      } | null;
      if (r?.isError)
        throw Object.assign(new Error(textOf(result) || words(PLUGIN).refusalNoText(name)), {
          result,
        });
      const sc = r?.structuredContent;
      if (taking && epoch === (epochs.get(s) ?? 0)) {
        if (!sc?.key || sc.key === slot.key) {
          d.stood(slot);
          slot.provisional = sc?.provisional === true;
        }
        if (!service && name === tool("stand")) {
          const a = attempts.get(s);
          if (a) a.adopted = true;
          d.held(s, slot); // also confirms an explicit stand by an older bridge
          epochs.set(s, epoch + 1);
        }
      }
      const place = heldPlace(sc) ?? slot.place;
      return {
        content: textOf(result),
        ...(service && name === tool("stand") && place
          ? {
              place,
              provisional: sc?.provisional === true,
              key: typeof sc?.key === "string" ? sc.key : undefined,
              fresh: typeof sc?.fresh === "boolean" ? sc.fresh : undefined,
            }
          : {}),
      };
    },
    observe(
      slot: Slot,
      kind: string | null,
      data?: {
        key?: unknown;
        place?: Partial<Place>;
        provisional?: unknown;
        automatic?: unknown;
        frame?: { type?: string };
      },
    ) {
      // Holding follows the bridge's held/hello event, never a tool's apparent success.
      if (kind === "held" || kind === "attached" || data?.frame?.type === "hello") d.stood(slot);
      if ((kind === "held" || kind === "released") && typeof data?.key === "string")
        slot.key = data.key;
      if (kind === "held") {
        slot.place = heldPlace(data) ?? slot.place;
        slot.provisional = data?.provisional === true;
        if (data?.automatic === false && slot.session) {
          epochs.set(slot.session, (epochs.get(slot.session) ?? 0) + 1);
          const a = attempts.get(slot.session);
          if (a) a.adopted = true;
        }
      }
      if (kind === "released" || kind === "dead" || kind === "evicted" || kind === "stopped")
        slot.holding = false;
      if (kind === "stopped" && slot.session)
        epochs.set(slot.session, (epochs.get(slot.session) ?? 0) + 1);
      return kind === "held" && data?.automatic === true;
    },
    cancel,
    forget(s: string, word: PutDown | null = null, event?: EndEvent) {
      const slot = d.slots.get(s);
      if (!slot) return;
      const a = attempts.get(s);
      if (a) {
        a.cancelledHere = true;
        return;
      }
      slot.ownStop = true;
      void putDown(slot, word, event); // the bridge's shutdown releases the standing: key, socket, busy line
      drop(s, slot);
    },
    stopSlots(home: Home | null, spare: Slot | null) {
      const slots = [...d.slots.values()];
      const left = writeLostMarker(d.authDir(), slots, home);
      if (spare) {
        spare.ownStop = true;
        spare.bridge.stop();
      }
      const going = slots.filter((slot) => !(slot.session && attempts.get(slot.session)?.onWire));
      for (const slot of going) slot.ownStop = true;
      d.slots.clear();
      // A reload is an announced absence: the seats wait for the next instance (#7493).
      awaying = Promise.all(going.map((slot) => putDown(slot, "away"))).then(() => {});
      return left;
    },
    /** The `away` words of the last stopSlots, answered or timed out. */
    awayed: () => awaying,
    half: {
      async seatRoot(s: string, realm: string, karta: string, isCancelled: () => boolean) {
        if (cancelled(s) || isCancelled()) return { cancelled: true } as const;
        const attempt: Life = {
          cancelled: isCancelled,
          cancelledHere: false,
          slot: undefined as Slot | undefined,
        };
        attempts.set(s, attempt);
        // The root is being seated here: other instances of the process wait for the outcome (#11463).
        attempt.withdraw = seatClaim(
          s,
          new Promise<void>((r) => {
            attempt.over = r;
          }),
          d.slots,
        );
        return seatBy(
          {
            slotFor: async (root) => {
              const slot = await d.slotFor(root);
              attempt.slot = slot;
              attempt.foreign = foreign(slot, d.slots);
              return slot;
            },
            awaitReady: d.awaitReady,
            callThrough: async (...args) => {
              attempt.onWire = true;
              attempt.fresh = true;
              // Read before the wire: a session removed meanwhile forgets its claim.
              const claim = d.claiming?.(args[3]) === true;
              try {
                const out = await d.callThrough(...args);
                if (out.fresh === false) attempt.returned = true;
                // A bridge without the mark (an older release) proves an ordinary seat as before;
                // a claim's seat is owned only on the mark.
                const fresh = out.fresh === true || (out.fresh === undefined && !claim);
                if (fresh && out.provisional === true && out.key && out.place)
                  attempt.owned = { key: out.key, place: out.place };
                return out;
              } catch (e) {
                attempt.failure = (e as Error).message;
                throw e;
              } finally {
                attempt.onWire = false;
              }
            },
            modelOf: d.modelOf,
            claiming: d.claiming,
            resumeDeferred: d.resumeDeferred,
            cancelled,
            provisional: (slot) => slot.provisional === true,
            recorded,
          },
          s,
          realm,
          karta,
        );
      },
      cancelSeat: cancel,
      satellite: (s: string) => !!d.slots.get(s)?.satelliteOf,
      async releaseSeat(s: string) {
        const attempt = attempts.get(s);
        const slot = attempt?.slot;
        if (!slot) return;
        if (attempt?.foreign) return;
        let last: Promise<void> | undefined;
        do {
          last = attempt?.explicit;
          await last;
        } while (attempt?.explicit !== last);
        const to = d.movedTo?.(s);
        if (to && slot.holding && !deleted.has(s)) return hand(s, slot, to, attempt);
        const owned = attempt?.owned;
        if (
          !owned ||
          attempt?.adopted ||
          !slot.holding ||
          slot.key !== owned.key ||
          slot.provisional !== true
        ) {
          // Returned explicit places and a newer explicit stand are not this attempt's property.
          if (attempt?.fresh && !attempt.explicit && (slot.holding || attempt.failure))
            d.failed(
              attempt.returned
                ? words(SPAWNED_FOR).kept(slot.key ?? s)
                : words(ROOT_SEAT).cleanupFailed(
                    slot.key ?? s,
                    attempt.failure ?? words(ROOT_SEAT).unproven(),
                  ),
            );
          if (
            d.stopped() ||
            deleted.has(s) ||
            (attempt?.fresh && !attempt.explicit && !attempt.returned)
          ) {
            slot.ownStop = true;
            slot.bridge.stop();
            drop(s, slot);
          }
          return;
        }
        slot.ownStop = true;
        let finished = () => {};
        if (attempt)
          attempt.closing = new Promise<void>((r) => {
            finished = r;
          });
        try {
          const failure = attempts.get(s)?.failure;
          if (!slot.holding && failure) throw new Error(failure);
          if (slot.holding) {
            const p = owned.place;
            const result = await slot.bridge.request(
              "tools/call",
              {
                name: tool("channel"),
                arguments: { action: "revoke", realm: p.realm, karta: p.karta, standing: p.name },
              },
              { service: true, timeoutMs: 10_000 },
            );
            if (result?.isError) throw new Error(textOf(result));
          }
        } catch (e) {
          d.failed(words(ROOT_SEAT).cleanupFailed(slot.key ?? s, (e as Error).message));
        } finally {
          slot.bridge.stop();
          drop(s, slot);
          finished();
        }
      },
      finishSeat(s: string) {
        const a = attempts.get(s);
        attempts.delete(s);
        a?.over?.(); // the seating is over: the root's seat is where this attempt left it
        a?.withdraw?.();
      },
    },
  };
}
