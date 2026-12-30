// Loss marker records (marker.ts): the plugin instance's location and a record of a seat its
// bridge held (graph @nks/nks-dev: #5140, #6626, #6625).

/** The plugin instance's location (ctx.location): directory and workspace. */
export interface Home {
  directory: string;
  workspace?: string | null;
}

export interface LostEntry {
  /** Read-time hint only: another BB process wrote this root's marker. */
  waitForTurn?: boolean;
  session: string;
  dir: string | null;
  key: string | null;
  child?: boolean;
  capabilities?: string;
  /** A record of the session's move to another folder (moves.ts), not of an instance stop. */
  moved?: boolean;
  of?: { realm: string; karta: string; name: string } | null;
  noted?: boolean;
  /** The child's seat name — its revoke by name before "held" after a reload. */
  name?: string;
  /** The child's own seat as held — graph, role and name: a revoke after a reload names it, never
   * the launcher's role (a child may stand on another role, #7505). */
  seat?: { realm: string; karta: string; name: string } | null;
  /** A leave accepted before the stop, waiting for its turn's end — the end must still come (№1317 [19]). */
  leaving?: string;
  /** When the session stood on the seat (its hold record's stoodAt): the era two markers are judged by (case №954). */
  stoodAt?: number;
}

/**
 * A marker record: a child carries the root's seat, the told turn and its seat name.
 * A former record's errand case (room) is not read: the platform says which cases are left.
 */
export const entryOf = (e: LostEntry): LostEntry => ({
  session: e.session,
  dir: e.dir ?? null,
  key: e.key ?? null,
  child: !!e.child,
  ...(typeof e.stoodAt === "number" ? { stoodAt: e.stoodAt } : {}),
  ...(e.moved ? { moved: true } : {}),
  ...(e.child
    ? {
        of: e.of ?? null,
        ...(e.capabilities ? { capabilities: e.capabilities } : {}),
        ...(e.noted ? { noted: true } : {}),
        ...(e.name ? { name: e.name } : {}),
        ...(e.seat ? { seat: e.seat } : {}),
        ...(e.leaving ? { leaving: e.leaving } : {}),
      }
    : {}),
});
