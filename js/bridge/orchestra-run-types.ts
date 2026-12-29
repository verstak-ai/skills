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
/** What a stopped run holds and waits for, as read at one state of it (orchestra-held-share.ts). */
export interface HeldShare {
  /** The state it was read at: the sleep's start and cursor, or the end. */
  mark: string;
  /** The open line taken, by its key; absent — none. */
  key?: string;
  /** Its own question stands unanswered, or the line's term has not come. */
  waits: boolean;
  /** When a wait by a term alone is over (epoch ms). */
  until?: number;
}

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
    /** The open cases this run's seats opened under the call's case (#14776), by case id: the
     * platform's mark of the last entry seen and our cursor in the case's own numbering. */
    children?: Record<string, { last: number; cursor: number }>;
    /** The row came from an earlier build, whose cursors named the child cases by ids of the
     * database: a case with no cursor here is read as passed up to this moment. */
    children_since?: string;
    /** Entry share could not be read; retry once the journal is available. */
    share_pending?: boolean;
    /** An OpenCode run slept on such a failure before its exit stop: the live state it
     * returns to, so a confirmed read without an open share still stops the seat. */
    exit_from?: RunState;
    /** The waking word whose continuations failed after the harness started, and how many
     * times in a row (orchestra-wake-fail.ts, #12946). */
    wake_fails?: { word: number; count: number };
    /** Words the parked seat took (dshpark.ts, #13573) not yet handed to a launched
     * continuation: a refused launch keeps them, and the next tact wakes on them again. */
    seat_words?: number;
    /** Open partial line with no outgoing ask, open child case, or future due (#15067). */
    unfinished?: { key: string; retries: number; escalated?: boolean };
    /** Local due alarm timestamp (ISO) for a partial line waiting on due alone (#15067). */
    due_at?: string;
    due_key?: string;
    /** Subsequent future due alarms queued behind `due_at` so delivering A promotes B (#15067). */
    due_more?: { at: string; key: string }[];
    /** Pending synthetic due/unfinished wake awaiting a raised OpenCode server's door (#15067). */
    raised_auto?: boolean;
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
  /** A bb launch that failed after its take (#13826): how many times, what it was launched by and
   * when the call was taken; without `bb` beside it the next tact launches the row again.
   * `unsure` — the failure does not prove that bb made no thread. */
  relaunch?: {
    fails: number;
    project?: string;
    provider?: string;
    bin?: string;
    taken: string;
    unsure?: boolean;
    /** The take itself was not confirmed (`taken` — its first try): no tree is laid yet, the
     * repeat takes, lays and launches. */
    untaken?: boolean;
  };
  /** The bb thread that called this agent, and the title of its own (#14523): local alone, kept
   * for a repeat of the launch and for the platform's call after this run's end. */
  bb_parent?: string;
  bb_title?: string;
  /** The narrow profile this one launch was called with (#14720): its repeats, continuations and
   * the platform's own call after its end keep it. */
  bb_capabilities?: "oracle,collab";
  /** The permission mode the agent was born with (#14845): its continuations keep it. mode: null —
   * the launch was told none; permitted — the machine let its agents work without
   * confirmations then; turns — that decided how this one was born. */
  permission?: { mode: string | null; permitted: boolean; turns: boolean };
  /** A thread raised and managed through the local `bb` CLI (#13430, #13431). */
  bb?: {
    thread?: string;
    project: string;
    provider: string;
    environment?: string;
    bin?: string;
    dispatched_at: string;
    baseline_updated_at?: string;
    active_seen?: boolean;
    /** The session worked beside its ended turn when last seen (orchestra-bb-idle.ts, #14753);
     * `quiet_at` — since when it no longer does. */
    background?: boolean;
    quiet_at?: string;
    /** That work was cut by the runtime's end, not finished: the thread is woken to look. */
    cut?: boolean;
    final?: string;
    exit?: string;
    stopped?: string;
    archived?: string;
  };
  /** A process the bridge started itself (#10777): dsh's, or a headless harness's as `harness`
   * names it (#12904) — the field keeps its name for the rows on disk. Its pid, its event file,
   * what it said. */
  dsh?: {
    pid: number;
    /** The process's birth time from ps (#12752): with the pid it names the process; a pid
     * born at another time is not ours. Absent on rows written before it. */
    born?: string;
    events: string;
    /** This run's model overlay: its path in the command line proves the pid ours. */
    model?: string;
    /** A headless launch's own mark, the token after its harness's marker flag in the command
     * line: proves the pid ours — never as a substring, never the session id (#12904). */
    mark?: string;
    session?: string;
    /** The session id a headless launch assigned (#12904): `session` is recorded only when the
     * events name this one. */
    assigned?: string;
    /** Another session the events named than the one assigned: the run ends with
     * `<harness>_session_mismatch` and is never resumed. */
    mismatch?: string;
    /** The turn's end: dsh's `final` reason kind; a headless harness's "completed" for a clean
     * turn end, else its own word for it (#12904). */
    final?: string;
    /** When a failed turn's end was first seen with the process still alive (agy, #12907). */
    final_at?: string;
    /** A log-only failure candidate waiting for frozen events past grace (agy 429 + timer, #13218). */
    log_fail?: { at: string; events_bytes: number; mark_end: number; cleared?: boolean };
    /** The process outlived its failed turn past the grace and its stop was sent (#12907). */
    hung?: boolean;
    /** Observed exit: its code, or "unknown" when not proven ours after a restart. */
    exit?: string;
    /** Our stop done: the process (a headless run's whole captured tree) gone by it. */
    terminated?: string;
    /** A headless run's stop sent (#12904): why, when, and the tree captured for it — pids with
     * their birth times; `terminated` follows once every one of them is gone. */
    signalled?: { why: string; at: string; tree: { pid: number; born: string }[] };
    /** The pids whose signal was refused, `<pid> <code>`. */
    signal_failed?: string;
    /** The survivors of SIGTERM past the grace and their descendants, killed (#7522, #12906). */
    forced?: { at: string; pids: number[]; skipped?: number[]; unknown?: string[] };
    /** Why the last pass bound no seat: a reading that was unknown (R2) — tried again. */
    bind_unknown?: string;
    /** The confirmation of the stop not read — `<pid> <reason>`: not done until read (#12904). */
    confirm_unread?: string;
    /** Why the stop left the process alive: it serves another live session, or that was not
     * read (#12817) — the session alone stopped; tried again each observation. */
    spared?: string;
  };
  realm: string;
  /** Original invite author, retained for the same caller gate on a continuation. */
  author?: string;
  /** The original author's account id (#11011), when the invite carried it. */
  author_user_seq?: number;
  room: string;
  invite: number;
  /** The invite a continuation registers on (#10995): the ownerless invite the call's ended
   * seat left; absent — the call's own invite. The row keeps its key by `invite`. */
  pair?: number;
  /** The invite the present seat's signals named: a seat of the continuation's new pair takes
   * the row over once (orchestra-quench.ts foldTape). */
  seat_pair?: number;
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
  /** The own orders of a row an earlier build laid (#15497), whose ids there were not the public
   * ones: an order on the seat issued no later than `until`, with a reason of ours, is one of
   * them and gives its public id to `orders` (orchestra-foreign.ts). */
  unnamed_orders?: { until: string; reasons: string[] };
  /** A foreign stop order on the call's seat, set at its FIRST reading and never erased —
   * not by re-reads, not by a continuation's rollback, not by the registry merge. While it
   * stands there is no sleep and no continuation: the run ends (#10995 review 5). */
  foreign_stop?: { id: string; state: string; at: string };
  /** Monotonic continuation attempt number; never rolled back with the sleep snapshot. */
  wakes?: number;
  state: RunState;
  at: string;
  why?: string;
  /** Launch may have started, even if a later observer replaces why. */
  launch_unclear?: boolean;
  /** Observed by a bridge that reports BB exits before stand (#14522). */
  bb_unseated?: boolean;
  bb_refused_thread?: string;
  /** The refusal code named in the call's case after the take (#12929): never named again. */
  case_refused?: string;
  /** The lasting end (#11556): its class, when it was first seen terminal, and `why` as it was
   * then — the tree cleanup rewrites `why`, never this. */
  end?: { cause: string; at: string; why?: string };
  /** Our own stop orders as sent: the seat id each named and the reason it was issued with
   * (composition_empty, no_join, client_exited); and our own revoke of a gone process's seat by
   * the seat's own session, with no order (own_revoke, #12941). */
  sent?: { order?: string; seat: string; reason: string }[];
  /** The last judgment of the call's share at an exit or a sleep (orchestra-case-share.ts,
   * #12941): open, not, or unknown when not read, why, and when — the registry tells it alone. */
  share_judgment?: { open: boolean | "unknown"; why: string; at: string };
  /** Open cases its seats opened under the call's, as last read (#14776): its share is not empty. */
  children_open?: number;
  /** What the stopped run holds, for its lead's pulse (#14774). */
  held?: HeldShare;
  /** The one revoke of a gone process's seat by its own session (#12941): revoked, gone,
   * refused_<status>, failed …, no_seat_session — never repeated. */
  own_revoke?: string;
  standing_id?: string;
  holder_gen?: number;
  /** The last signal of the call whose seat address is incomplete and is not read whole yet
   * (orchestra-seat-whole.ts); told — a tact has named it. While it waits, no stop goes by an
   * empty composition or a missing seat. */
  seat_unread?: { signal: Record<string, unknown>; told?: boolean };
  /** A headless run's seats the tape named with its pair but not yet proven its own (#12904):
   * by seat id, each with its composition so far. A bridge of the run's own process tree seen
   * holding one binds it as `standing_id` (orchestra-headless-seat.ts); the rest are not ours. */
  seat_claims?: Record<
    string,
    { holder_gen?: number; n?: number; rooms?: number; sat?: boolean; idle_due?: boolean }
  >;
  n?: number;
  /** Last signal n whose parked empty-composition stop was refused (#14725). */
  park_empty_refused_n?: number;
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
