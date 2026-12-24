// A launch's terminal is not closed while its client still holds a live seat through this
// daemon — any seat, not only the call's (8.14.1 on a machine: the call's seat was over, the same
// OpenCode process had stood another place, and the reap killed a live agent). What the daemon
// knows itself: its thin bridges' sessions with a seat standing, by the bridge's pid; a bridge
// started by a client inside an Orca terminal inherits that terminal's handle in its environment.
// Closed by default: an environment not read is no proof of "not here" — the terminal is kept.
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";

/** A live session of this daemon: its thin bridge's pid and the seats it stands. */
export interface SeatHolder {
  pid: number;
  /** The bridge's birth (bridge-births.ts): with the pid, its pair; absent — not read. */
  born?: string;
  seats: string[];
  /** The seats' standing ids, null where not known; absent — not read. */
  ids?: (string | null)[];
  /** The seats' addresses known so far and the bb thread the session runs for (null — not under
   * bb): whose call it is (orchestra-bb-parents.ts). */
  addresses?: string[];
  /** The seats' graphs, in the order of `ids`. */
  realms?: string[];
  thread?: string | null;
  /** A turn or work beside it runs in the session (harnessworks.ts), or it is a subagent's
   * own seat, live until its errand's outcome: its runtime is not unloaded (#14753). */
  works?: boolean;
}
/** Why this terminal must not be closed — `client_holds_seat <seat>` or `client_hold_unknown
 * (<refusal>)`; null — every live seat holder was read and none stands in it. */
export type Held = ((terminal: string) => Promise<string | null>) & { snapshot?: () => Held };

export const noHeld: Held = () => Promise.resolve(null);

const KEY = "ORCA_TERMINAL_HANDLE=";
const ENV_WORD = /^[A-Za-z_][A-Za-z0-9_]*=/;

/** A process's environment as read, or why it was not. */
type Environ = { words: string[] } | { refused: string };
/** The Orca terminal a process was started in (null — none in a read environment), or why its
 * environment was not read. */
export type TerminalRead = { terminal: string | null } | { refused: string };

const fromProc = (pid: number): Promise<Environ> =>
  readFile(`/proc/${pid}/environ`, "utf8").then(
    (s) => (s ? { words: s.split("\0") } : { refused: "environ_empty" }),
    (e: NodeJS.ErrnoException) => ({ refused: `environ_${e.code ?? "unreadable"}` }),
  );

const fromPs = (pid: number): Promise<Environ> =>
  new Promise((done) =>
    execFile(
      "ps",
      ["eww", "-o", "command=", "-p", String(pid)],
      { windowsHide: true, timeout: 5_000 },
      (e, out) => {
        if (e)
          return done({
            refused: e.killed || e.signal ? "ps_timeout" : `ps_exit_${String(e.code ?? "unknown")}`,
          });
        const words = String(out).trim().split(/\s+/).filter(Boolean);
        if (!words.length) return done({ refused: "ps_empty" });
        // ps may print the command alone when it may not show the environment.
        done(words.some((s) => ENV_WORD.test(s)) ? { words } : { refused: "ps_no_environment" });
      },
    ),
  );

/** The environment of a process of this user: /proc on Linux, `ps eww` elsewhere. */
const environOf = (pid: number): Promise<Environ> =>
  process.platform === "linux" ? fromProc(pid) : fromPs(pid);

export async function terminalOf(pid: number): Promise<TerminalRead> {
  const env = await environOf(pid);
  if ("refused" in env) return env;
  const found = env.words.find((s) => s.startsWith(KEY));
  return { terminal: found ? found.slice(KEY.length) : null };
}

/** Whether a live seat stands in this terminal, by the daemon's own sessions — every seat of
 * every holder seen in it, the terminal and the way out (case №6388); one holder not read makes
 * the answer unknown unless another is seen holding it. */
export const heldBy = (holders: () => SeatHolder[], terminalOfPid = terminalOf): Held => {
  const evaluate = async (
    terminal: string,
    reads: Promise<{ holder: SeatHolder; read: TerminalRead }[]>,
  ): Promise<string | null> => {
    let unknown: string | null = null;
    const seats = new Set<string>();
    for (const { holder: h, read } of await reads) {
      if ("refused" in read) unknown ??= read.refused;
      else if (read.terminal === terminal) for (const s of h.seats) seats.add(s);
    }
    if (seats.size)
      // Sorted: the word is the set of holders, not the order the daemon lists them in.
      return `client_holds_seat ${[...seats].sort().join(", ")} in terminal ${terminal} — to free it: revoke or stop that seat (the bridge's \`stop <seat>\`), or close the terminal`;
    return unknown ? `client_hold_unknown (${unknown})` : null;
  };
  const take = () =>
    Promise.all(
      holders()
        .filter((h) => h.seats.length)
        .map(async (holder) => ({ holder, read: await terminalOfPid(holder.pid) })),
    );
  const held: Held = (terminal) => evaluate(terminal, take());
  held.snapshot = () => {
    let reads: ReturnType<typeof take> | undefined;
    return (terminal) => evaluate(terminal, (reads ??= take()));
  };
  return held;
};

/** What a tact last said of each run's kept terminal: a word goes once per change (case №6388). */
const told = new Map<string, string>();

/**
 * The row of a run whose terminal a live seat holder keeps — the run's own seat named — said
 * only when it differs from what the last tact said of this run; `kept` null — the run is free
 * again, a later hold is said anew.
 */
export function sayHeld(
  said: string[],
  r: { realm: string; room: string; invite: number; standing_id?: string },
  kept: string | null,
  row: (why: string) => string,
  cause: string,
): void {
  const key = `${r.realm}|${r.room}|${r.invite}`;
  if (!kept) return void told.delete(key);
  const line = row(`${cause}, ${kept}; the run's seat ${r.standing_id ?? "none"}`);
  if (told.get(key) === line) return;
  told.set(key, line);
  said.push(line);
}
