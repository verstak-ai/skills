import type { ModelRef } from "./exec-spec.ts";
import type { RunTree } from "./orchestra-tree-types.ts";

export type RunState =
  | "preparing"
  | "ambiguity"
  | "launched"
  | "raised"
  | "stopping"
  | "dormant"
  | "ended"
  | "refused"
  | "no_seat";
export interface Run {
  /** The sleep of a cleanly exited dsh run (#10995): since when, the case journal cursor, and
   * what a word in the case must name to wake the continuation. */
  dormant?: {
    since: string;
    cursor: number | null;
    /** The standing ids the call's seat had — the first and each after a continuation. */
    seats?: string[];
    /** The invited role's karta node UUID, from the invite entry of the same journal. */
    karta?: string;
    /** The seat's own asks — entry number → the ask author's standing id; an answer to one wakes. */
    asks?: Record<string, string>;
    /** Waking words the live agent had before the sleep, past a word still waiting for its
     * body at the sleep's entry: they never wake again. */
    seen?: number[];
    /** Entry share could not be read; retry once the journal is available. */
    share_pending?: boolean;
    /** An OpenCode run slept on such a failure before its exit stop: the live state it
     * returns to, so a confirmed read without an open share still stops the seat. */
    exit_from?: RunState;
  };
  tree?: RunTree;
  exec?: {
    attempt: string;
    receipt: string;
    server: string;
    model: ModelRef;
    session?: string;
    incarnation?: string;
    /** Observed exact-client exit, not proof of durable halt. */
    exit?: string;
  };
  /** A dsh process the bridge started itself (#10777): its pid, its event file, what it said. */
  dsh?: {
    pid: number;
    /** The process's birth time from ps (#12752): with the pid it names the process; a pid
     * born at another time is not ours. Absent on rows written before it. */
    born?: string;
    events: string;
    /** This run's model overlay: its path in the command line proves the pid ours. */
    model?: string;
    session?: string;
    /** The `final` event's reason kind. */
    final?: string;
    /** Observed exit: its code, or "unknown" when not proven ours after a restart. */
    exit?: string;
    terminated?: string;
    /** Why the stop left the process alive: it serves another live session, or that was not
     * read (#12817) — the session alone stopped; tried again each observation. */
    spared?: string;
  };
  realm: string;
  /** Original invite author, retained for the same caller gate on a continuation. */
  author?: string;
  /** The original author's account id (#11011), when the invite carried it. */
  author_user_id?: string;
  room: string;
  invite: number;
  /** The invite a continuation registers on (#10995): the ownerless invite the call's ended
   * seat left; absent — the call's own invite. The row keeps its key by `invite`. */
  pair?: number;
  karta: number;
  launcher: string;
  harness: string;
  model: string;
  repository: string;
  worktree: string;
  terminal?: string;
  runtime?: string;
  /** The launch answer's prompt words (#9966): delivery "submit" with outcome
   * "handed-to-terminal" is the only observed proof the brief was handed over. */
  prompt?: { delivery: string; outcome: string };
  /** The launch answer's receipt words (#9966), a safe short projection. */
  receipt?: { mode: string; reason: string };
  closed?: string;
  process_end?: {
    kind: "exited" | "crashed" | "quenched" | "unknown";
    code?: number;
    signal?: string;
    by?: string;
    at: string;
    session?: string;
  };
  /** The ids of the run's own stop orders — the call's exit stop and every continuation's.
   * An order naming the seat outside this list is someone else's (#10995 review 4). */
  orders?: string[];
  /** A foreign stop order on the call's seat, set at its FIRST reading and never erased —
   * not by re-reads, not by a continuation's rollback, not by the registry merge. While it
   * stands there is no sleep and no continuation: the run ends (#10995 review 5). */
  foreign_stop?: { id: string; state: string; at: string };
  /** Monotonic continuation attempt number; never rolled back with the sleep snapshot. */
  wakes?: number;
  state: RunState;
  at: string;
  why?: string;
  /** The lasting end (#11556): its class, when it was first seen terminal, and `why` as it was
   * then — the tree cleanup rewrites `why`, never this. */
  end?: { cause: string; at: string; why?: string };
  /** Our own stop orders as sent: the seat id each named and the reason it was issued with
   * (composition_empty, no_join, client_exited). */
  sent?: { order?: string; seat: string; reason: string }[];
  standing_id?: string;
  n?: number;
  rooms?: number;
  sat?: boolean;
  /** The platform's idle_due for this seat stands, not yet followed by any other signal (#6010). */
  idle_due?: boolean;
  /** A source read or stop 410 established that the seat ended, not that the client exited. */
  seat_ended?: boolean;
  order_id?: string;
  stopping_at?: string;
  stop_outcome?: string;
  /** A failed order after the exact terminal exited was replaced once by the exit stop. */
  restop?: boolean;
  /** The daemon's own close of the launch's terminal, settled (#11099): client_exited, a proof
   * of ours that did not hold, or reap_exhausted. */
  reaped?: string;
  /** Transient refusals of that close so far; it is tried again until a bound. */
  reap_tries?: number;
  /** When the local Orca first called the row's terminal stale with no seat held in it here
   * (#11685): the row no longer counts toward its launcher's limit, nothing else changes. */
  terminal_absent?: string;
  /** The launch's Orca call carried no ORCA_ENVIRONMENT / ORCA_PAIRING_CODE: its terminal lives
   * on the local Orca, and only such a row may be asked about there (#11685). */
  orca_local?: boolean;
  /** The proof of the client's end a tree cleanup saw, kept apart from `why` (a kept tree's
   * reason overwrites it) and bound to this very run (#11189). */
  client_gone?: { proof: string; identity: string };
}
