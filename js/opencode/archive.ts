// An archived session is ended — one rule across the plugin (graph @nks/nks-dev, nodes #11476,
// #11362, #9256, #11657): delivery already refuses an archived session (host.ts accepting); a
// runner that creates its sessions archived grew a live root seat each. Archived at this
// instance's first sighting — closed, never seated; then out of the archive before anything was
// seated (the host unarchives a launcher's `run --archived` session at its prompt) — reads only,
// never seated. Archived later — ended as a deleted one is, its end reported to the server as
// session_closed; out of the archive after that — as any live session. The host says it by the
// session.archived / session.unarchived events (session.updated on older hosts).
/* eslint-disable @typescript-eslint/no-explicit-any -- SDK events and answers without a schema */
import { stopArchived } from "./cuts.ts";
import { archivedIn } from "./host.ts";
import type { Context } from "./plugin.ts";

/** closed — no call goes; reads — graph reads only, never seated; live — as any session. */
export type Hold = "closed" | "reads" | "live";

export interface ArchiveDoors {
  /**
   * The session went into the archive: ended as a deleted one is (plugin.ts). `still` — this
   * archive stands: false once out of it, and an end deferred past that is dropped.
   */
  end(session: string, still: () => boolean): void;
  /** What the session's calls may do, set before anything was seated for it. */
  hold(session: string, how: Hold): void;
  /** Out of the archive after an end: the end goes, words reach it again. */
  revive(session: string): void;
}

export function createArchive(ctx: Context, d: ArchiveDoors) {
  const archived = new Set<string>();
  const born = new Set<string>(); // archived at the first sighting, nothing seated since
  const readers = new Set<string>(); // a launcher's archived run: reads only (#11657)
  const ends = new Map<string, object>(); // the archive whose end is under way, by session
  // Sessions whose verdict is settled — read once or heard by an event — and the reads in flight:
  // a session this instance never heard of (a cold child) is read once, not per call.
  const known = new Map<string, Promise<void> | true>();
  const set = (session: string, how: Hold, into: Set<string>): void => {
    into.add(session);
    d.hold(session, how);
  };
  const note = (session: string): void => {
    if (archived.has(session) || readers.has(session)) return;
    archived.add(session);
    set(session, "closed", born);
  };
  const enter = (session: string): void => {
    if (stopArchived(session)) return; // the stop's own archive
    readers.delete(session);
    if (archived.has(session)) return;
    // Nothing read of it yet — nothing seated: the event is its first sighting, as a read would be.
    if (known.get(session) !== true) return note(session);
    archived.add(session);
    const mark = {};
    ends.set(session, mark);
    d.end(session, () => ends.get(session) === mark);
  };
  const leave = (session: string, explicit: boolean): void => {
    if (born.delete(session)) {
      archived.delete(session);
      set(session, "reads", readers);
    } else if (archived.delete(session)) {
      ends.delete(session); // an end still waiting is dropped: this archive is no more
      d.hold(session, "live");
      d.revive(session);
    } else if (explicit && !readers.has(session) && known.get(session) !== true) {
      // Out of an archive this instance has not yet read — its read may still be in flight: the
      // session was archived before its first sighting, the same launcher's run.
      set(session, "reads", readers);
    }
  };
  return {
    /**
     * Before the tools half raises a bridge or forwards a stand for a session, root or child: its
     * own info, read once; archived — closed like one archived at its first sighting.
     * Unreadable — not settled, read again next time; the stop's own archive is the stop's.
     */
    vet(session: string): Promise<void> | void {
      const k = known.get(session);
      if (k) return k === true ? undefined : k;
      if (stopArchived(session)) return;
      const read = ctx.session.get({ sessionID: session } as any).then(
        (info: any) => {
          if (known.get(session) !== read) return; // an event settled it meanwhile
          known.set(session, true);
          if (archivedIn(info) && !stopArchived(session)) note(session);
        },
        () => void (known.get(session) === read && known.delete(session)),
      );
      known.set(session, read);
      return read;
    },
    /** The directory a root seats in; an archived or reading session has none (rootseat.ts). */
    async directoryOf(session: string): Promise<string | null> {
      if (readers.has(session)) return null;
      const info: any = await ctx.session.get({ sessionID: session } as any).catch(() => null);
      if (info) known.set(session, true);
      if (archivedIn(info)) {
        note(session);
        return null;
      }
      if (readers.has(session)) return null;
      const dir = info?.location?.directory ?? info?.data?.location?.directory;
      return typeof dir === "string" && dir.trim() ? dir : null;
    },
    onEvent(ev: any): void {
      const session: unknown = ev?.data?.sessionID;
      if (typeof session !== "string") return;
      if (ev.type === "session.archived") return enter(session);
      if (ev.type === "session.unarchived") return leave(session, true);
      // An event with the session's info (or its archive) says it: no read needed.
      const of = ev.type === "session.created" || ev.type === "session.updated";
      if (of && (ev.data?.info || archivedIn(ev.data))) known.set(session, true);
      if (ev.type === "session.created" && archivedIn(ev.data)) return note(session);
      if (ev.type !== "session.updated") return;
      if (archivedIn(ev.data)) enter(session);
      else leave(session, false);
    },
    forget(session: string): void {
      for (const s of [archived, born, readers]) s.delete(session);
      ends.delete(session);
      known.delete(session);
    },
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
