// The orchestrator names its raise refusal in the call's case (graph @nks/nks-dev, nodes #12929,
// #7523, #12753) by its own code in the door's alphabet — the door: orchestra-refuse-post.ts. A
// call our account already refused with the code it would refuse now is neither taken nor
// refused again: the queue's last refusal of the account, or this daemon's own memory of what
// it named; another code — the call is judged as usual.
import { ORCHESTRA } from "../delivery/index.ts";
import { refusalsOf } from "../shared/api/orchestra.ts";
import { words } from "../shared/lang.ts";
import { type Account, accountOf, sameAccount, userNumber } from "./orchestra-account.ts";
import type { Launchers } from "./orchestra-launchers.ts";
import { AUTO_WITHDRAWN } from "./orchestra-modes.ts";
import { namedRefusals, rememberRefusal } from "./orchestra-refusal-store.ts";
import type { Post } from "./orchestra-refuse-post.ts";
import { PASSING_READS } from "./orchestra-role.ts";
import type { Run } from "./orchestra-runs.ts";

export { refuseCall } from "./orchestra-refuse-post.ts";
type Row = Record<string, unknown>;
/** Not a refusal of the call: a wait, a sleeping share, a read that failed, the api's own
 * answer to a take — a transient read's codes come from PASSING_READS (orchestra-role.ts,
 * #14872): they decide nothing, the next tact judges the call anew. */
const NOT_REFUSALS = new Set([
  "dormant_share",
  "limit_reached",
  "cloning",
  AUTO_WITHDRAWN,
  "call_not_open",
  "call_unknown",
  ...PASSING_READS,
]);

/** Whether the code refuses the call; another machine's call (`*_elsewhere`) is not ours to. */
export const refusable = (raw: string): boolean =>
  !NOT_REFUSALS.has(raw) && !raw.endsWith("_elsewhere") && !raw.endsWith(", retry");

/** The code in the door's alphabet `[a-z0-9][a-z0-9_.-]{0,63}`. */
export function refusalCode(raw: string): string {
  const code = raw
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, "_")
    .replace(/^[^a-z0-9]+/, "")
    .slice(0, 64)
    .replace(/[_.-]+$/, "");
  return code || "refused";
}

/** A refusal's account: an id, or a handle with or without "@". */
const byOf = (by: string): Account =>
  userNumber(by.trim())
    ? { id: by.trim().toLowerCase(), handle: "" }
    : { id: "", handle: accountOf(by.trim().startsWith("@") ? by : `@${by}`) ?? "" };

/** The code our account's last refusal on the call names, as the queue carries it. */
export function ourRefusal(source: Row, account: Account): string | null {
  const ours = refusalsOf(source.refusals).filter((r) => sameAccount(byOf(r.by_user), account));
  return ours.length ? ours[ours.length - 1].reason : null;
}

/** The queue says our account already refused the call with the code it would refuse now. */
export const refusedAlready = (
  source: Row,
  raw: string,
  account: Account,
  authDir: string,
  server: string,
): boolean => {
  if (!refusable(raw)) return false;
  const code = refusalCode(raw);
  const queue = ourRefusal(source, account);
  if (queue !== null) return queue === code;
  const found = Object.entries(namedRefusals(authDir))
    .filter(([key]) => receiptMatches(key, source, account, server))
    .map(([, value]) => value);
  for (const [key, value] of named) {
    const prefix = `${authDir}|`;
    if (key.startsWith(prefix) && receiptMatches(key.slice(prefix.length), source, account, server))
      found.push(value);
  }
  found.sort((a, b) => b.at - a.at);
  return found[0]?.code === code;
};

const receiptKey = (source: Row, account: Account, server: string): string =>
  JSON.stringify([
    server,
    { id: account.id, handle: account.handle },
    source.realm,
    source.room,
    Number(source.invite),
  ]);

/** Old single-identity keys remain readable; a conflicting pair of UUIDs never matches by handle. */
function receiptMatches(key: string, source: Row, account: Account, server: string): boolean {
  try {
    const value: unknown = JSON.parse(key);
    if (!Array.isArray(value) || value.length !== 5) return false;
    const [where, who, realm, room, invite] = value;
    if (
      where !== server ||
      realm !== source.realm ||
      room !== source.room ||
      invite !== Number(source.invite)
    )
      return false;
    const prior: Account =
      typeof who === "string"
        ? {
            id: who.startsWith("id:") ? who.slice(3) : "",
            handle: who.startsWith("handle:") ? who.slice(7) : "",
          }
        : {
            id: typeof who?.id === "string" ? who.id : "",
            handle: typeof who?.handle === "string" ? who.handle : "",
          };
    return sameAccount(prior, account) === true;
  } catch {
    return false;
  }
}

/** What this daemon has named per call: never the same code twice for the same call. */
const named = new Map<string, { code: string; at: number }>();

/** The refusal's fate: told now, already in the case, answered by a refusal of the door — or
 * nothing settled (not a refusal, the api unreached). */
export type Refused = "told" | "already" | "answered" | null;

/** Refuse the call in its case unless our account already did with this very code. */
export async function refuseRow(
  source: Row,
  raw: string,
  account: Account,
  post: Post,
  authDir: string,
  server: string,
): Promise<Refused> {
  if (!refusable(raw)) return null;
  const code = refusalCode(raw);
  const realm = String(source.realm),
    room = String(source.room),
    invite = Number(source.invite);
  const key = receiptKey(source, account, server);
  if (refusedAlready(source, raw, account, authDir, server)) return "already";
  const got = await post(realm, room, invite, code);
  if (got.fate === "unreached") return null;
  named.set(`${authDir}|${key}`, { code, at: Date.now() });
  if (got.fate === "told") rememberRefusal(authDir, key, code, got.entryId);
  return got.fate;
}

/** The raising half's refusal: named in the case, and the tact line saying so. */
export function caseRefuser(
  account: Account,
  post: Post,
  authDir: string,
  server: string,
): (source: Row, raw: string) => Promise<string> {
  return async (source, raw) => {
    const fate = await refuseRow(source, raw, account, post, authDir, server);
    if (fate === "told") return words(ORCHESTRA).caseRefused(raw);
    return fate === "already" ? words(ORCHESTRA).caseRefusedAlready(raw) : raw;
  };
}

/** The account of the launchers' key. */
export const accountOfLaunchers = (ls: Launchers): Account => ({
  id: ls.accountId ?? "",
  handle: ls.account,
});

/** The code a taken call was refused with and its case was not told; null — nothing to tell. A
 * taken call whose repeat was refused is told even past the boundary: the take is ours. */
export function untold(r: Run, led: readonly string[]): string | null {
  const why = r.end?.why ?? r.why;
  if (r.case_refused || !why || !refusable(why)) return null;
  // BB accepted spawn but the first turn ended before registration (#14522).
  // Do not replay old ends after upgrade, or cancel a take while a thread may still start.
  if (
    r.state !== "refused" &&
    !(
      r.state === "ended" &&
      r.bb_unseated &&
      r.bb?.exit &&
      !r.standing_id &&
      !r.foreign_stop &&
      !r.dormant &&
      !Object.keys(r.seat_claims ?? {}).length &&
      (why.startsWith("bb_failed_") || why === "bb_ended_unseated")
    )
  )
    return null;
  return led.includes(r.realm) || r.relaunch ? why : null;
}

/** A launch that took the call and refused after it (the harness did not rise, #7523): its
 * code is named once — the row remembers it. */
export async function refuseTaken(
  runs: Record<string, Run>,
  account: Account,
  post: Post,
  led: readonly string[],
  authDir: string,
  server: string,
): Promise<void> {
  for (const r of Object.values(runs)) {
    const why = untold(r, led);
    if (!why) continue;
    const got = await refuseRow({ ...r }, why, account, post, authDir, server);
    if (got) r.case_refused = refusalCode(why);
  }
}
