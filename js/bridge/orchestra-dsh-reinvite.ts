// The call's own ownerless invite (graph @nks/nks-dev, node #10995): when the call's seat ends
// with the role's lines still open, the platform invites the role again — author null, payload
// {cause: "ownerless", gone_standing: <the ended seat>} (api holder #48; seen on LAB, live run
// of 8.14.0). Its pair {invite, room} is what the continuation registers with; the first pair
// was revoked with the seat. Another live seat already on it answers 409 spawned_for_claimed:
// the share went to someone else, and the call ends instead of sleeping again.
import { type CaseEntry, readCaseHistory } from "./orchestra-case-read.ts";
import { waitingOf } from "./orchestra-dsh-wake.ts";
import { type Run, runKey } from "./orchestra-runs.ts";
import { seatRevoked } from "./orchestra-seat-revoked.ts";

type Row = Record<string, unknown>;

/** The platform's invite opened by the end of one of these seats. */
const ownerlessOf = (e: CaseEntry, seats: ReadonlySet<string>): boolean =>
  e.kind === "invite" &&
  !e.author_standing_id &&
  e.cause === "ownerless" &&
  !!e.gone_standing &&
  seats.has(e.gone_standing);

/**
 * The call's last ownerless invite in its journal: its number when nobody has come in on it,
 * claimed when another seat did. None — the continuation keeps the pair it has. An ownerless
 * invite one of the call's own seats came in on is spent: an earlier continuation's.
 */
export function ownInvite(
  entries: CaseEntry[],
  seats: readonly string[],
): { invite: number } | { claimed: number } | { withdrawn: number } | null {
  const own = new Set(seats);
  // The platform's waiting call for this seat (#14777), taken by another: the share went with it.
  const waiting = entries.filter((e) => waitingOf(e, own)).map((e) => e.n);
  const taken = entries.find(
    (e) =>
      e.kind === "joined" &&
      waiting.includes(e.in_reply_to ?? 0) &&
      !!e.author_standing_id &&
      !own.has(e.author_standing_id),
  );
  if (taken?.in_reply_to) return { claimed: taken.in_reply_to };
  const found = entries.filter((e) => ownerlessOf(e, own)).at(-1);
  if (!found) return null;
  const joined = entries.filter((e) => e.kind === "joined" && e.in_reply_to === found.n);
  if (joined.some((e) => !!e.author_standing_id && !own.has(e.author_standing_id)))
    return { claimed: found.n };
  if (joined.length) return null;
  // Withdrawn by its author (case №6685 [20], #13572): the seat is gone and the pair with it.
  if (entries.some((e) => e.kind === "withdraw" && e.in_reply_to === found.n))
    return { withdrawn: found.n };
  return { invite: found.n };
}

/** The share went to another seat: the code the call ends with. */
export const SHARE_CLAIMED = "dormant_share_claimed";
/** The call's seat ended and its ownerless invite was withdrawn: no live pair is left, and a
 * continuation on the spent one would be refused 422 spawned_for_unknown again and again —
 * the sleep ends instead (#13572). */
export const PAIR_SPENT = "dormant_pair_spent";

/**
 * Before a continuation: the journal from the call's invite names the pair it registers on —
 * the call's open ownerless invite, else the pair it had while its seat stands. Claimed by
 * another seat, or no live pair left (PAIR_SPENT) — the code the call ends with; the read's
 * refusal rides out as thrown.
 */
export async function pairFor(
  base: string,
  token: string,
  r: Run,
  all: readonly Run[] = [r],
): Promise<string | null> {
  // The revoke is judged against the whole registry, as the raise judges it (case №6685 [34]):
  // an earlier run's seat of the role, ended by its own end, is no person's revoke of the role.
  const revoked = await seatRevoked(
    base,
    token,
    r.room,
    r.invite,
    r.dormant?.karta ?? undefined,
    all.includes(r) ? all : [r, ...all],
  );
  if (revoked && revoked !== "seat_revoked") throw new Error(revoked);
  if (revoked) return revoked;
  const { entries } = await readCaseHistory(base, token, r.room, Math.max(0, r.invite - 1));
  const seats = callSeats(r);
  const own = ownInvite(entries, seats);
  if (own && "claimed" in own) return SHARE_CLAIMED;
  if (own && "withdrawn" in own) return PAIR_SPENT;
  if (own) r.pair = own.invite;
  // The seat ended (a left revoked after its last joined) and no ownerless invite of it is open:
  // the pair it had went with it — never wake into it (#13572).
  // A waiting call still open is such a pair (#14777).
  else if (seatGone(entries, seats)) {
    const call = entries.filter((e) => waitingOf(e, new Set(seats))).at(-1);
    if (!call || entries.some((e) => e.kind === "withdraw" && e.in_reply_to === call.n))
      return PAIR_SPENT;
    r.pair = call.n;
  }
  return null;
}

function seatGone(entries: CaseEntry[], seats: readonly string[]): boolean {
  const mine = (e: CaseEntry): boolean =>
    seats.includes(e.author_standing_id ?? "") ||
    (!!e.key?.startsWith("member:") && seats.includes(e.key.slice(7)));
  const last = (kind: string, reason?: string): number =>
    Math.max(
      0,
      ...entries
        .filter((e) => e.kind === kind && mine(e) && (!reason || e.reason === reason))
        .map((e) => e.n),
    );
  return last("left", "revoked") > last("joined");
}

/** The run a seat signal's pair names: the call's own invite, or the ownerless invite its
 * continuation sits on. */
export const signalRun = (
  realm: string,
  room: string,
  invite: number,
  runs: Record<string, Run>,
): Run | null =>
  runs[runKey(realm, room.toLowerCase(), invite)] ??
  runs[runKey(realm, room, invite)] ??
  Object.values(runs).find(
    (r) => r.realm === realm && r.pair === invite && r.room.toLowerCase() === room.toLowerCase(),
  ) ??
  null;

/**
 * A sleeping call's tact page shows another seat coming in on an invite: when that invite is
 * the call's own ownerless one, the share went on without it — no waking word needed. The
 * invite may lie behind the cursor, so the journal is read again from the call's invite.
 */
export async function claimedOnPage(
  base: string,
  token: string,
  r: Run,
  page: CaseEntry[],
): Promise<boolean> {
  const seats = callSeats(r);
  const foreign = page.some(
    (e) =>
      e.kind === "joined" &&
      e.in_reply_to !== null &&
      !!e.author_standing_id &&
      !seats.includes(e.author_standing_id),
  );
  if (!foreign) return false;
  const { entries } = await readCaseHistory(base, token, r.room, Math.max(0, r.invite - 1));
  const own = ownInvite(entries, seats);
  return !!own && "claimed" in own;
}

/** The seats a sleeping call answers for: every id it had and the one it holds now. */
export const callSeats = (r: Run): string[] => [
  ...new Set([...(r.dormant?.seats ?? []), r.standing_id].filter((s): s is string => !!s)),
];

/**
 * An invite row the raising half must leave alone (#10995): the ownerless invite a sleeping
 * call's seat left behind is that call's share — its continuation registers on it; a fresh
 * agent raised for it would be a second holder of the same lines.
 */
export function dormantShare(source: Row, runs: Record<string, Run>): boolean {
  if (
    source.author ||
    (source.cause !== "ownerless" && source.cause !== "waiting") ||
    typeof source.gone_standing !== "string"
  )
    return false;
  const gone = source.gone_standing;
  return Object.values(runs).some(
    (r) =>
      r.realm === source.realm &&
      r.room === source.room &&
      !!r.dormant &&
      r.state !== "ended" &&
      r.state !== "refused" &&
      callSeats(r).includes(gone),
  );
}
