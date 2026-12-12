// Child session bridges of the "tools" half (tools.ts): a bridge of its own per child standing
// (#5154, a satellite of the root's seat — #6002) and a lead subagent's return after a plugin
// reload (#6625; #6550, rule 3). A stopping plugin pauses the children's holding bridges (the
// suspend method, bridge/suspend.ts): seat, cases and busy line wait; the key, the root's seat,
// the errand case and the told turn go into the loss marker (keep.ts). The new instance raises
// the child's bridge as the same satellite and returns the seat by key, silently to the child;
// the parent is the session's parentID (leads.ts). Not returned — an end with a word to the parent.
import { envName, method } from "../delivery/index.ts";
import { sleep } from "./bridge-io.ts";
import type { Keeper } from "./keep.ts";
import type { Leads } from "./leaddoors.ts";
import { W } from "./leadwords.ts";
import type { LostEntry } from "./records.ts";
import type { Slot } from "./tools.ts";
import { handedOver } from "./twins.ts";

/**
 * A child's return deadline (#9241): a transient `none` — the daemon mid-handover, a slow
 * return — outlives any count of tries. A satellite's own death has no window (runend.ts);
 * the term covers the daemon's waits: its death window of mortal seats is 60 s, a handover
 * up to ~50 s more.
 */
const BACK_MS = Number(process.env[envName("CHILD_BACK_MS")]) || 75_000;
const BACK_PAUSE_MS = Number(process.env[envName("CHILD_BACK_PAUSE_MS")]) || 1_000;
/** A child bridge's pause before the plugin stops — no longer than this. */
export const PAUSE_MS = 1_500;

export interface ChildDoors {
  slots: Map<string, Slot>;
  spawn(args: string[]): Slot;
  keeper: Keeper<Slot>;
  leads: Leads;
  /** Readable, not archived and in this location (moves.ts canReturn): an archived child ended — the door records its end. */
  exists(session: string): Promise<boolean>;
  stopped(): boolean;
  /** A child's run is over: usage to the bridge, the bridge goes down (live), a write by the root's bridge is a refusal (#6361). */
  endRun(session: string, live?: boolean): void;
}

export function createChildren(d: ChildDoors) {
  const coming = new Map<string, Promise<unknown>>(); // marker children whose slot is still coming up
  const narrowing = new Map<string, Promise<Slot>>();
  /**
   * A child session's bridge for its own standing — one per session: a live one is returned,
   * a dead one replaced with its seat memory; get→set is synchronous, so two standing calls of
   * one batch take one bridge. back — a previous instance's marker record: memory from it, a silent return.
   */
  function childSlot(
    sessionID: string,
    parent?: Slot | null,
    back?: LostEntry,
    extraArgs: string[] = [],
  ): Slot {
    const have = d.slots.get(sessionID);
    if (have && !have.bridge.failure) return have;
    const was =
      have ?? (back && { satelliteOf: back.of, dir: back.dir, key: back.key, stood: true });
    // The root holds a seat — the child's bridge is its satellite (satellite.ts).
    const of = was?.satelliteOf ?? parent?.place ?? null;
    const args =
      have?.childArgs ?? (back?.capabilities ? ["--capabilities", back.capabilities] : extraArgs);
    const own = d.spawn([...(of || args.length ? ["--satellite"] : []), ...args]);
    own.childArgs = args;
    const capsIndex = args.indexOf("--capabilities");
    own.capabilities = capsIndex >= 0 ? args[capsIndex + 1] : undefined;
    own.satelliteOf = of;
    own.session = sessionID;
    own.child = true;
    own.dir = was?.dir ?? null;
    own.key = was?.key ?? null;
    d.slots.set(sessionID, own);
    // A dead child bridge's replacement returns its seat at once by key: the child's writes in that window would go authorless.
    if (was?.stood && own.key)
      own.resume = d.keeper
        .resume(own, sessionID, !!back, back ? BACK_MS : undefined)
        .finally(() => (own.resume = null));
    return own;
  }

  async function narrowOracle(sessionID: string, parent?: Slot | null): Promise<Slot> {
    const pending = narrowing.get(sessionID);
    if (pending) return pending;
    const transition = doNarrowOracle(sessionID, parent);
    narrowing.set(sessionID, transition);
    try {
      return await transition;
    } finally {
      narrowing.delete(sessionID);
    }
  }

  async function doNarrowOracle(sessionID: string, parent?: Slot | null): Promise<Slot> {
    const have = d.slots.get(sessionID);
    if (!have || have.bridge.failure)
      return childSlot(sessionID, parent, undefined, ["--capabilities", "oracle"]);
    if (have.capabilities === "oracle") return have;
    const deadline = Date.now() + 5_000;
    while (have.busy > 0 && Date.now() < deadline) await sleep(20);
    if (have.busy > 0) throw new Error("Cannot narrow a busy child bridge");
    const was = {
      satelliteOf: have.satelliteOf ?? parent?.place ?? null,
      dir: have.dir,
      key: have.key,
      stood: have.stood,
      place: have.place,
    };
    if (have.holding && have.key)
      await have.bridge
        .request(method("suspend"), {}, { timeoutMs: PAUSE_MS, service: true })
        .catch(() => {});
    have.ownStop = true;
    have.bridge.stop();
    d.slots.delete(sessionID);
    const own = childSlot(
      sessionID,
      parent,
      was.key
        ? {
            session: sessionID,
            dir: was.dir,
            key: was.key,
            child: true,
            of: was.satelliteOf,
            capabilities: "oracle",
          }
        : undefined,
      ["--capabilities", "oracle"],
    );
    own.stood = was.stood;
    own.place = was.place;
    return own;
  }

  /** A previous instance's child: the same satellite, the seat by key; not returned — the end. */
  async function back(e: LostEntry): Promise<void> {
    // Not a satellite — not a lead (#6550 item 4): its run ended with the previous instance.
    if (!e.of) return d.endRun(e.session, false);
    const until = Date.now() + BACK_MS;
    d.leads.back(e.session, e);
    // A child's call that came before its slot waits for it (coming), not for the root's bridge.
    const ready = (async () => {
      // The session is unreadable — the child has ended: its write would go by the root's bridge (#6361).
      if (!(await d.exists(e.session)))
        return void (await d.leads.fail(e.session, W().reloadUnreadable()));
      if (!e.key) return void (await d.leads.fail(e.session, W().reloadNoKey()));
      return childSlot(e.session, null, e);
    })();
    coming.set(e.session, ready);
    const own = await ready.finally(() => coming.delete(e.session));
    if (!own) return;
    const cancelled = () =>
      d.stopped() || d.leads.ended(e.session) || d.slots.get(e.session) !== own;
    while (!own.holding) {
      await own.resume;
      if (cancelled()) return;
      if (own.holding || own.refused?.length || Date.now() >= until) break;
      await sleep(Math.min(BACK_PAUSE_MS, until - Date.now()));
      if (cancelled()) return;
      own.resume = d.keeper
        .resume(own, e.session, true, Math.max(0, until - Date.now()))
        .finally(() => (own.resume = null));
    }
    // An earlier era's seat refused by the bridge (case №954): the parent hears why, the child nothing.
    if (!own.holding)
      await d.leads.fail(
        e.session,
        own.refused?.length ? W().reloadStale(own.refused.join(", ")) : W().reloadNotBack(),
      );
  }

  /** The plugin stops: the children's holding bridges pause, their seat and cases wait for the new instance. */
  async function pause(): Promise<void> {
    const held = [...d.slots.values()].filter(
      (s) => s.child && s.satelliteOf && s.holding && s.session,
    );
    for (const s of held) {
      const was = d.leads.snapshot(s.session as string);
      s.noted = was.noted;
      // An accepted pending leave survives the stop: the next instance's back() ends it (№1317 [19]).
      if (was.leaving) s.leaving = was.leaving;
    }
    await Promise.all(
      held.map((s) =>
        s.bridge
          .request(method("suspend"), {}, { timeoutMs: PAUSE_MS, service: true })
          .catch(() => {}),
      ),
    );
  }

  /** A marker child's slot is coming up — wait for it (errors are not here). */
  const settled = async (session: string): Promise<unknown> => {
    await handedOver(session); // the child's satellite is still on its way from the previous folder (handoff.ts)
    await narrowing.get(session)?.catch(() => {});
    return coming.get(session)?.catch(() => {});
  };

  return { childSlot, narrowOracle, back, pause, settled };
}
