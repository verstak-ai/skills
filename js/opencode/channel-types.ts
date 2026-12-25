// The OpenCode channel contract (#4266).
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
