// The channel half (graph @nks/nks-dev #4266): the bridge holds the socket; the plugin prompts
// the session. Direct words steer; wake-up and stale batches queue, except a launcher's word to
// its lead (#7505). Case counts ride the next prompt; addressed case words wake (#6574).
// Life checks queue to the root (#1046). Delivery is handing control back to the agent (#4355).
// A frame goes to its bridge's session, or the freshest root if unnamed; a child gets only its own (#5154).
import { type ChannelEvent } from "../bridge/hold.ts";
import { envName, OPENCODE, PLUGIN } from "../delivery/index.ts";
import { addressedToMine } from "../shared/addressed.ts";
import { type Frame } from "../shared/channel.ts";
import { setSectionsLayout } from "../shared/frame-format.ts";
import { hinted, markFrame } from "../shared/frame-text.ts";
import { carryGraphReceipt } from "../shared/graph-receipt.ts";
import { words } from "../shared/lang.ts";
import { cardFrame } from "../shared/open-cards.ts";
import { deferredDirect } from "../shared/room-kinds.ts";
import { carryGraphMarks, deliveryKeys, isLifeCheck } from "../shared/seen.ts";
import { separateGraphBatch } from "../shared/softbatch.ts";
import { authDir } from "./bridge-io.ts";
import { laidEnds, noteEnds, rideEnds } from "./childendride.ts";
import { createCuts } from "./cuts.ts";
import { processDescendants, processParent, shareLineage } from "./cutwait.ts";
import { digestHolds } from "./digests.ts";
import { createHolds, live } from "./endgate.ts";
import { createHalts, descendantsOf } from "./halts.ts";
import { archiver } from "./host.ts";
import { channelEnds } from "./leadends.ts";
import { type ChildLeads, fromLauncher, NO_LEADS } from "./leadframes.ts";
import { pileCounts, pileText, settleCuts } from "./pilecuts.ts";
import {
  carryContextFrame,
  freshRiders,
  handRiders,
  type Pile,
  ridersInBatch,
  ridingOf,
  takeRiders,
  toPile,
  toRiders,
} from "./piles.ts";
import type { Context } from "./plugin.ts";
import { CHANNEL_PROMPT, forgetTurns, persistTurns } from "./stopturn.ts";
import { setupTacts } from "./tacts.ts";
import { type Say } from "./tools.ts";
import type { Laid } from "./turnend.ts";
import { createWakeAcks, wakeText } from "./wakehints.ts";

export interface Channel {
  /** The tools half's door: an event of session `session`'s bridge (null — nobody's yet); `child` — a child's own bridge. */
  onEvent(session: string | null, params: unknown, child?: boolean): void;
  /** OpenCode took a prompt of the session's queue (`inbox`; `how` — the event: delivered or cancelled), or the session went idle (no id). */
  taken(session: string, inbox?: string, how?: string): void;
  /** The session's turn is busy or free — by session.status. */
  status(session: string, busy: boolean): void;
  /** The session was deleted: its waiting tact has nowhere to go (tacts.ts), its stop goes (halts.ts). */
  gone(session: string): void;
  revived(session: string): void;
  /** The session or an ancestor is stopped (another instance's stop too): its turn is cut once; false — not stopped. */
  halt(session: string): boolean;
  /**
   * How the stop's interrupt of session `session` and its descendants ended, whichever instance of
   * the process cuts them: null — every turn is cut (or nothing was stopped), a code — the first
   * refusal (cutwait.ts). `signal` drops the wait.
   */
  halted(session: string | null, signal?: AbortSignal): Promise<string | null>;
  /** The plugin stops: what gathered leaves now. */
  stop(): void;
  /** Counts of records waiting for a passing prompt into root session `session`; null — none. */
  ride(session: string, put: (text: string) => void): void;
  /** The stop word a turn of root session `session` reads while it stays stopped; null — none. */
  stopWord(session: string): string | null;
}

const CASE_BATCH_MS = Number(process.env[envName("OPENCODE_BATCH_MS")]) || 5_000;
const CASE_BATCH_CAP = 20;
const PENDING_MAX_MS = Number(process.env[envName("OPENCODE_PENDING_MS")]) || 120_000;
const RIDERS_MAX = 500;
const MARKS_KEPT = 500;

/* eslint-disable @typescript-eslint/no-explicit-any -- bridge notifications without a schema */

export function setupChannel(
  ctx: Context,
  say: Say,
  freshestRoot: () => string | null,
  parents: ReadonlyMap<string, string> = new Map(),
  onStop: (session: string) => void = () => {},
  leads: ChildLeads = NO_LEADS,
  prompted: Laid = () => {},
): Channel {
  const W = words(OPENCODE);
  const P = words(PLUGIN);
  // In a BB thread a person reads the frames too: the sections layout (#14555), as the BB plugin's.
  setSectionsLayout(!!process.env.BB_THREAD_ID?.trim());
  // The instance's lineage joins the process's: a stop's confirmation waits for descendants other
  // instances serve, and reads their stops by the same chain those instances cut by (cutwait.ts).
  const unshare = shareLineage(parents);
  const halts = createHalts(
    (s) => parents.get(s) ?? processParent(s),
    authDir,
    (id, message) => say(W.haltUnwritten(id, message), "warning"),
    (id, message, kept) => say(W.haltUnlifted(id, message, kept), "warning"),
  );
  const ends = channelEnds(authDir, say);
  const holds = createHolds(ctx, say, W);

  async function deliver(
    session: string | null,
    text: string,
    frame = W.frame(),
    delivery: "steer" | "queue" = "steer",
    child = false,
  ): Promise<{ session: string; inbox: string | null } | null> {
    let id = session;
    if (id && ends.has(id)) return null;
    if (!(await holds.admit({ session: id, text, frame, delivery, child }))) return null; // endgate.ts
    id ??= freshestRoot();
    if (id && id !== session && !(await live(ctx, id))) id = null;
    if (!id) {
      say(W.nowhere(frame, text.slice(0, 120)), "error");
      return null;
    }
    if (ends.has(id)) return null;
    if (halts.halted(id)) {
      say(W.halted(frame, id), "warning");
      return null;
    }
    // An ended lead is woken by nothing — a frame, a pile, a tact, a word (#7505): the journal keeps it.
    if (child && leads.ended(id)) {
      say(W.childEnded(frame, id, text.slice(0, 120)), "info");
      return null;
    }
    const wake = wakeText(text, delivery === "steer" && tacts.occupied(id)); // a queued one: new turn
    text = rideEnds(id, wake.text); // a child_ended not yet in a prompt rides this one (childendride.ts)
    try {
      // The metadata marks the prompt as the channel's: a stop refuses its turn (stopturn.ts).
      const metadata = { [CHANNEL_PROMPT]: true };
      const p = { sessionID: id, text: markFrame(text), delivery, metadata };
      const r: any = await ctx.session.prompt(p);
      say(W.delivered(frame, id), "info");
      const inbox = r?.id ?? r?.data?.id;
      const got = { session: id, inbox: typeof inbox === "string" ? inbox : null };
      prompted(got.session, got.inbox, delivery, laidEnds(id, text));
      wakes.laid(got.session, got.inbox, wake.seal);
      return got;
    } catch (e) {
      say(W.notDelivered(frame, id, (e as Error).message), "error");
      return null;
    }
  }
  const piles = new Map<string, Pile>();
  const wakes = createWakeAcks((s) => leads.bridgeOf?.(s));
  const takenEarly = new Set<string>();
  // The attention tact does not enter a busy turn — it waits for its end, last (tacts.ts, #6569).
  const tacts = setupTacts(
    (session, text, what, child) => deliver(session, text, what, "queue", child),
    takenEarly,
    freshestRoot,
    say,
  );
  const tact = tacts.offer;
  function schedule(p: Pile): void {
    if (p.timer) clearTimeout(p.timer);
    const wait = p.pending
      ? Math.max(0, p.pending.at + PENDING_MAX_MS - Date.now())
      : CASE_BATCH_MS;
    p.timer = setTimeout(() => {
      p.timer = null;
      p.pending = null; // the window passed or OpenCode is silent about the taking past the limit
      void flush(p);
    }, wait);
    (p.timer as { unref?: () => void }).unref?.();
  }
  async function flush(p: Pile, ask = true): Promise<void> {
    if (p.timer) clearTimeout(p.timer);
    p.timer = null;
    settleCuts(p); // a cut batch's head rides with its frames (pilecuts.ts)
    const frames = fresh(p, p.held.splice(0));
    if (!frames.length) return;
    // A pile of counts only wakes no turn (#6574): it waits for a passing prompt.
    if (!frames.some((f) => addressedToMine(f))) return toRiders(p, frames, RIDERS_MAX);
    const at = Date.now();
    p.pending = { session: "", inbox: null, at };
    const t = takeRiders(p, false);
    const text = await pileText(t, frames, ask ? leads.bridgeOf?.(p.session ?? "") : null, p);
    void deliver(p.session, text, W.caseBatch(frames.length), "queue", p.child).then((got) => {
      // Without an id the taking is not seen: the next pile goes by the window.
      const inbox = got?.inbox && !takenEarly.delete(got.inbox) ? got.inbox : null;
      p.pending = got && inbox ? { session: got.session, inbox, at } : null;
      if (p.held.length) schedule(p);
    });
  }
  function pile(session: string | null, child: boolean, frame: Frame): void {
    // A stopped session gathers neither piles nor counts to ride until it stands again (#7440).
    if (session && halts.halted(session)) {
      const what = frame.id != null ? W.frameId(String(frame.id)) : W.frameNoId();
      return say(W.halted(what, session), "warning");
    }
    const key = `${child ? "child" : "root"}:${session ?? ""}`;
    let p = piles.get(key);
    if (!p)
      piles.set(
        key,
        (p = {
          session,
          child,
          held: [],
          riders: [],
          timer: null,
          pending: null,
          marks: new Set(),
        }),
      );
    if (frame.id && p.held.some((f) => f.id === frame.id)) return; // a repeat of a waiting one
    if (carryContextFrame(p, frame)) return;
    p.held.push(frame);
    if (!p.pending && p.held.length >= CASE_BATCH_CAP) return void flush(p);
    if (!p.timer) schedule(p);
  }
  const digests = digestHolds(
    piles,
    tacts.occupied,
    noteOwn,
    (id, { frame, raw, hints, child }, p) => {
      const text = ridingOf([p], frame, raw, hints);
      void deliver(id, text, W.frameId(String(frame.id ?? "?")), "queue", child);
    },
  );
  function noteOwn(p: Pile | undefined, keys: string[] | undefined): void {
    if (!p) return;
    for (const k of keys ?? []) p.marks.add(k);
    for (const old of p.marks) if (p.marks.size > MARKS_KEPT) p.marks.delete(old);
  }
  const fresh = freshRiders;
  function loud(session: string | null, text: string, child = false): void {
    say(text, "error");
    void deliver(session, text, W.frame(), "steer", child);
  }
  /** A batch containing the launcher's word steers its lead; other batches queue (#7505). */
  function batch(session: string | null, child: boolean, ev: ChannelEvent, what: string): void {
    const parts = separateGraphBatch(ev);
    for (const frame of parts.graph) pile(session, child, frame);
    const lead = launcherWordIn(session, child, parts.rest.frames);
    const key = `${child ? "child" : "root"}:${session ?? ""}`;
    if (
      !lead &&
      pileCounts(
        parts.rest,
        (f) => pile(session, child, f),
        () => piles.get(key),
      )
    )
      return;
    const own = piles.get(key);
    noteOwn(own, parts.rest.marks);
    if (!parts.rest.text) return;
    const b = { ...parts.rest, text: ridersInBatch(own, parts.rest) };
    if (lead) void deliver(session, b.text, what, "steer", child);
    else if (!tact(session, child, b, what)) void deliver(session, b.text, what, "queue", child);
  }
  const launcherWordIn = (
    session: string | null,
    child: boolean,
    frames?: Frame[] | null,
  ): boolean => {
    const launcher = child ? leads.launcherOf(session ?? "") : null;
    return !!frames?.some((f) => fromLauncher(f, launcher));
  };
  function dropPile(key: string): void {
    const p = piles.get(key);
    if (p?.timer) clearTimeout(p.timer);
    piles.delete(key);
  }
  const session = (): any => ctx.session;
  const cuts = createCuts({
    stopOf: (id) => halts.stopOf(id),
    halted: (id) => halts.halted(id),
    full: (id) => halts.full(id),
    canInterrupt: () => typeof session().interrupt === "function",
    interrupt: (id) => session().interrupt({ sessionID: id, resume: false }),
    dropped: (id) => {
      for (const k of ["child", "root"]) dropPile(`${k}:${id}`);
      tacts.gone(id);
    },
    refused: (id, why, last) => say(W.notDelivered(W.frame(), id, why), last ? "error" : "warning"),
    archive: archiver(ctx, (text) => say(text, "warning")),
  });
  const cut = cuts.cut;
  /** Owner stop cuts covered turns, drops pending deliveries and persists until an explicit stand. */
  function stopped(session: string | null, text: string, child: boolean, ev: ChannelEvent): void {
    say(text, "error");
    dropPile(`${child ? "child" : "root"}:${session ?? ""}`);
    if (!session) return;
    digests.gone(session);
    ends.end(session);
    // A child's end goes to its parent (leads.ts): no word is laid into the child.
    const alone = ev.reason === "revoked:silent";
    const full = typeof ev.order === "string";
    halts.stop(session, child ? null : text, alone, full);
    // Its channel messages beside the stop: a restarted plugin still refuses their turns (stopturn.ts).
    for (const s of [session, ...covered(descendantsOf(session, parents))]) {
      const unkept = persistTurns(s);
      if (unkept) say(W.haltUnwritten(s, unkept), "warning");
    }
    cut(session);
    cutBelow(session);
    onStop(session);
  }
  /** Of these descendants, the ones a stop covers: a stop alone (case #1046) covers none. */
  const covered = (of: Iterable<string>): string[] => [...of].filter((d) => halts.halted(d));
  const cutBelow = (session: string): void => {
    for (const d of covered(descendantsOf(session, parents))) cut(d);
  };

  return {
    status(session, on) {
      holds.poke(session);
      if (on) tacts.busy(session);
      else this.taken(session);
    },
    gone(session) {
      digests.gone(session);
      ends.end(session);
      holds.gone(session);
      for (const k of ["child", "root"]) dropPile(`${k}:${session}`);
      tacts.gone(session);
      halts.gone(session);
      cuts.forget(session);
    },
    /** Out of the archive (#11476): the session's end goes, words reach it again. */
    revived: (session: string) => ends.lift(session),
    // Each reading cuts the descendants this instance serves, a child born during the wait too;
    // other instances cut theirs by the same stops (plugin.ts sweep).
    async halted(session, signal) {
      const gen = session ? halts.stopOf(session) : null;
      const outcome = await cuts.outcome(() => {
        if (!session) return [];
        this.halt(session);
        return [session, ...covered(processDescendants(session))];
      }, signal);
      return session && halts.stopOf(session) !== gen ? "stop_superseded" : outcome;
    },
    halt(session) {
      if (!halts.halted(session)) return false;
      cut(session);
      cutBelow(session);
      return true;
    },
    taken(session, inbox, how) {
      if (inbox) wakes.taken(session, inbox, how === "session.inbox.cancelled");
      tacts.taken(session, inbox);
      if (!inbox && !tacts.occupied(session)) digests.flush(session);
      let matched = false;
      for (const p of piles.values()) {
        if (!p.pending || (inbox ? p.pending.inbox !== inbox : p.pending.session !== session))
          continue;
        matched = true;
        p.pending = null;
        void flush(p); // what gathered behind the turn has waited — it leaves now
      }
      // The taking overtook the prompt's answer: the id is remembered, the pile checks it by the answer.
      if (inbox && !matched) takenEarly.add(inbox);
      for (const old of takenEarly) if (takenEarly.size > 100) takenEarly.delete(old);
    },
    stop() {
      unshare();
      digests.stop();
      holds.stop();
      tacts.stop();
      cuts.stop();
      for (const p of piles.values()) {
        p.pending = null;
        void flush(p, false); // the plugin stops: no ask of a bridge going down
      }
    },
    ride(session, put) {
      if (ends.has(session) || halts.halted(session)) return;
      const own = [...piles.values()].filter(
        (p) => !p.child && (p.session === session || (!p.session && freshestRoot() === session)),
      );
      handRiders(own, put, noteOwn);
    },
    stopWord(session) {
      const word = halts.wordOf(session, P.stoppedAny());
      return word === null ? null : markFrame(P.stoppedTurn(word));
    },
    onEvent(session, params: any, child = false) {
      const ev = params?.data as ChannelEvent | undefined;
      if (!ev || typeof ev !== "object") return;
      holds.poke(session);
      if (session && ends.has(session)) {
        if (ev.kind === "held" && params?.data?.automatic === false) ends.lift(session);
        else {
          say(
            halts.halted(session)
              ? W.halted(W.frame(), session)
              : W.sessionClosed(session, W.frame()),
            "warning",
          );
          return;
        }
      }
      noteEnds(session, ev); // child_ended: as any frame or batch, its body rides to a prompt (childendride.ts)
      switch (ev.kind) {
        case "frame": {
          const frame = cardFrame(ev.frame ?? null);
          carryGraphMarks(frame, ev.marks);
          carryGraphReceipt(frame, ev.seen, authDir());
          // Service frames wake nothing: hello proves the socket is held, and only that.
          if (frame?.type === "hello") {
            pile(session, child, frame);
            return say(P.listening(), "info");
          }
          // The bridge's; liveness is never a turn, the older life check frame neither (#11362).
          if (frame?.type === "status" || frame?.type === "life_check" || isLifeCheck(frame))
            return;
          // The frame's path (#5851): with event_kind — the kind's rule, without — its own stack (#4957).
          // The launcher's word to its working lead steers its turn whatever its stack (#7505).
          const steers = !!frame && launcherWordIn(session, child, [frame]);
          if (frame && !steers && deferredDirect(frame)) {
            const id = session ?? freshestRoot();
            if (id && halts.halted(id))
              return say(
                W.halted(frame.id != null ? W.frameId(String(frame.id)) : W.frameNoId(), id),
                "warning",
              );
            if (id) digests.offer(id, child, frame, ev);
            return;
          }
          if (frame && !steers && toPile(frame)) return pile(session, child, hinted(frame, ev));
          const own = piles.get(`${child ? "child" : "root"}:${session ?? ""}`);
          noteOwn(own, deliveryKeys(frame)); // the frame enters as text — the pile's count skips it
          void deliver(
            session,
            ridingOf(own ? [own] : [], frame, ev.raw ?? "", ev.hints),
            frame?.id != null ? W.frameId(String(frame.id)) : W.frameNoId(),
            "steer",
            child,
          );
          return;
        }
        // A child's bridge word goes only to it (child): it is not the root's (#6625).
        case "dead":
          loud(session, P.dead(String(ev.code)), child);
          return;
        case "stopped":
          // A seat put out for silence ends alone: a live descendant answers for itself (#1046).
          stopped(session, P.stopped(ev.text ?? ""), child, ev);
          return;
        case "stale":
          return batch(session, child, ev, W.staleBatch());
        case "backlog":
          // A wake-up with the backlog — one prompt per pile, queued: steered mid-turn it would cut the doer's work (#5140).
          return batch(session, child, ev, W.wakeBatch(ev.frames?.length ?? 0));
        case "lost":
          // Hearing loss is a service observation, not a reason to start a turn.
          if (ev.text) say(ev.text, "warning");
          return;
        case "resumed":
          // The bridge returned the seat itself (#5366): the taken name goes into the session.
          if (ev.text) say(ev.text, "warning");
          return;
        case "return_failed": // a return that did not happen: a word to act on (#5140)
        case "seat_result":
          if (ev.text) {
            say(ev.text, "warning");
            const label = ev.kind === "return_failed" ? W.returnFailedLabel() : W.resumedLabel();
            void deliver(session, ev.text, label, "steer", child);
          }
          return;
        case "held":
          if (params?.data?.automatic === false) {
            // only an attributed explicit transition lifts the stop
            if (session && halts.halted(session)) forgetTurns(session); // a lifted stop's record goes; a live stand keeps them (stopturn.ts)
            halts.held(session);
            for (const s of session ? [session, ...descendantsOf(session, parents)] : [])
              if (!halts.halted(s)) cuts.forget(s, true);
          }
          say(W.held(ev.key ?? ""), "info");
          return;
        case "released":
          say(W.released(ev.key ?? "", ev.text ?? ""), "warning");
          return;
        case "evicted":
          loud(session, P.evicted(String(ev.code)), child);
          return;
        case "alive":
          loud(session, P.alive(ev.version ?? ""), child);
          return;
        case "note":
          if (ev.text) say(P.note(ev.text), "warning");
          return;
        default:
          return;
      }
    },
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
