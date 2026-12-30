// Case-local revocations (#12607); the journal, not a local run registry, is the source.
import { type CaseEntry, readCaseHistory } from "./orchestra-case-read.ts";
import type { Run } from "./orchestra-runs.ts";

const reported = new Set<string>();
const PLATFORM_ENDS = new Set(["gone", "silent", "session_ended"]);

/**
 * A left of reason revoked that is the seat's own end, not a hand (case №6388; nks-api
 * f55a8162, #4949): by.id the seat itself or its satellite_of — any other seat is foreign, first,
 * whatever ended_by says (LAB 08.12: a revoke from another seat's session carries ended_by self
 * and that seat's by.id); with no by, ended_by self — by its socket's token (a stop, a harness
 * event such as a process death, the life check); no ended_by and a platform reason (gone,
 * silent, session_ended). ended_by person — foreign. Without the new fields — the rule before
 * them (`legacy`). A foreign stop order outranks all (the caller).
 */
function ownEnd(e: CaseEntry, seat: string, legacy: () => boolean): boolean {
  if (e.by_standing) return e.by_standing === seat || e.by_standing === e.satellite_of;
  if (e.ended_by === "self") return true;
  if (e.ended_by === "person") return false;
  // The platform's end has a reason of its own and no ended_by (#4911: silent, session_ended,
  // gone). session_ended — the holder's session ended and its wait ran out (case №6688 [13]: our
  // run's seat, read as a person's revoke, refused the role at [24]).
  if (!e.ended_by && e.ended_reason && PLATFORM_ENDS.has(e.ended_reason)) return true;
  return legacy();
}

/** The seat ids our own stop orders named, as the rows recorded them sent (#12863); a row of an
 * earlier build — the seat of its recorded own order. A foreign stop on the row outranks. */
export const quenchedSeats = (runs: readonly Run[]): Set<string> =>
  new Set(
    runs
      .filter((r) => !r.foreign_stop)
      .flatMap((r) =>
        r.sent?.length
          ? r.sent.map((s) => s.seat)
          : r.order_id && r.orders?.includes(r.order_id) && r.standing_id
            ? [r.standing_id]
            : [],
      )
      .filter((s) => !!s),
  );

export function revokedForRole(
  entries: CaseEntry[],
  role: string,
  own: ReadonlySet<string> = new Set(),
  stopped: ReadonlySet<string> = new Set(),
  quenchedIds: Iterable<unknown> = [],
  call?: CaseEntry,
): { revoked: boolean; unmatched: string[] } {
  const quenched = new Set(quenchedIds);
  const joins = new Map<string, string>();
  const users = new Map<string, string>();
  for (const e of entries) {
    if (e.kind !== "joined" || !e.author_standing_id) continue;
    if (e.author_karta_node_id) joins.set(e.author_standing_id, e.author_karta_node_id);
    if (e.author_user_id) users.set(e.author_standing_id, e.author_user_id);
  }
  const unmatched = new Set<string>();
  let revoked = false;
  for (const e of entries) {
    if (e.kind !== "left" || e.reason !== "revoked") continue;
    const seat = e.key?.startsWith("member:") ? e.key.slice(7) : e.author_standing_id;
    if (!seat) continue;
    // Without the new fields and by.id the left's `by` names an account (a revoke from no seat's
    // session, or an older api): the seat's own release and a revoke by its account's person
    // carry the same `by`. Only another account is proof of a foreign end; otherwise a proven own
    // exit in the registry tells the two apart.
    const seatUser = users.get(seat);
    const legacy = (): boolean =>
      !(e.by_user && seatUser && e.by_user !== seatUser) &&
      (e.author_standing_id === seat || (!e.author_standing_id && own.has(seat)));
    // Our own quench of the seat is our end, whatever ended_by/by the api writes (#10052: the
    // orchestrator's own orders read by person).
    if (!stopped.has(seat) && (quenched.has(seat) || ownEnd(e, seat, legacy))) continue;
    const authorRole = e.karta_id ?? joins.get(seat);
    if (!authorRole) unmatched.add(seat);
    else if (authorRole === role) {
      // Only this replacement, never an old call or a platform return (#14983).
      const replacement =
        call?.kind === "invite" &&
        call.to_karta_node_id === role &&
        call.n > e.n &&
        !call.cause &&
        !call.aborted &&
        !call.body_pending &&
        !!e.by_standing &&
        e.by_standing !== seat &&
        call.author_standing_id === e.by_standing;
      if (!replacement) revoked = true;
    }
  }
  return { revoked, unmatched: [...unmatched] };
}

export async function seatRevoked(
  base: string,
  token: string,
  { realm, room }: { realm: string; room: string },
  invite: number,
  knownRole?: string,
  runs: readonly Run[] = [],
): Promise<string | null> {
  try {
    const { entries } = await readCaseHistory(base, token, { realm, room }, 0);
    const call = entries.find((e) => e.n === invite && e.kind === "invite");
    const role = call?.to_karta_node_id ?? knownRole;
    if (!role) return "seat_role_unverified";
    const relevant = runs.filter((r) => r.realm === realm && r.room === room);
    const seats = (r: Run): string[] =>
      [...new Set([...(r.dormant?.seats ?? []), r.standing_id])].filter((s): s is string => !!s);
    // Without the left's own marks, only a clean exit of ours tells our release from a revoke by
    // the account's person (the machine and the person share it) — never a live row's seat.
    const own = new Set(
      relevant.filter((r) => r.closed === "client_exited" && !r.foreign_stop).flatMap(seats),
    );
    const stopped = new Set(relevant.filter((r) => !!r.foreign_stop).flatMap(seats));
    const result = revokedForRole(entries, role, own, stopped, quenchedSeats(relevant), call);
    // A missing joined entry is not evidence of revocation; report the seat once, never guess.
    for (const seat of result.unmatched) {
      const key = `${room}|${seat}`;
      if (!reported.has(key)) {
        reported.add(key);
        process.stderr.write(`seat_revoked_unmatched ${room} ${seat}\n`);
      }
    }
    return result.revoked ? "seat_revoked" : null;
  } catch {
    return "seat_history_unreadable";
  }
}
