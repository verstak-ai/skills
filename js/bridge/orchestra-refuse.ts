// The orchestrator names its raise refusal in the call's case (graph @nks/nks-dev, nodes #12929,
// #7523, #12753) by its own code in the door's alphabet — the door: orchestra-refuse-post.ts. A
// call our account already refused with the code it would refuse now is neither taken nor
// refused again: the queue's last refusal of the account, or this daemon's own memory of what
// it named; another code — the call is judged as usual.
import { ORCHESTRA } from "../delivery/index.ts";
import { refusalsOf } from "../shared/api/orchestra.ts";
import { words } from "../shared/lang.ts";
import { type Account, accountOf, sameAccount, UUID } from "./orchestra-account.ts";
import type { Launchers } from "./orchestra-launchers.ts";
import type { Post } from "./orchestra-refuse-post.ts";
import { type Run, runKey } from "./orchestra-runs.ts";

export { refuseCall } from "./orchestra-refuse-post.ts";
type Row = Record<string, unknown>;
/** Not a refusal of the call: a wait, a sleeping share, a read that failed, the api's own
 * answer to a take. */
const NOT_REFUSALS = new Set([
  "dormant_share",
  "limit_reached",
  "cloning",
  "role_unreadable",
  "call_not_open",
  "call_unknown",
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
  UUID.test(by.trim())
    ? { id: by.trim().toLowerCase(), handle: "" }
    : { id: "", handle: accountOf(by.trim().startsWith("@") ? by : `@${by}`) ?? "" };

/** The code our account's last refusal on the call names, as the queue carries it. */
export function ourRefusal(source: Row, account: Account): string | null {
  const ours = refusalsOf(source.refusals).filter((r) => sameAccount(byOf(r.by_user), account));
  return ours.length ? ours[ours.length - 1].reason : null;
}

/** The queue says our account already refused the call with the code it would refuse now. */
export const refusedAlready = (source: Row, raw: string, account: Account): boolean =>
  refusable(raw) && ourRefusal(source, account) === refusalCode(raw);

/** What this daemon has named per call: never the same code twice for the same call. */
const named = new Map<string, string>();

/** The refusal's fate: told now, already in the case, answered by a refusal of the door — or
 * nothing settled (not a refusal, the api unreached). */
export type Refused = "told" | "already" | "answered" | null;

/** Refuse the call in its case unless our account already did with this very code. */
export async function refuseRow(
  source: Row,
  raw: string,
  account: Account,
  post: Post,
): Promise<Refused> {
  if (!refusable(raw)) return null;
  const code = refusalCode(raw);
  const realm = String(source.realm),
    room = String(source.room),
    invite = Number(source.invite);
  const key = runKey(realm, room, invite);
  if ((named.get(key) ?? ourRefusal(source, account)) === code) return "already";
  const got = await post(realm, room, invite, code);
  if (got === "unreached") return null;
  named.set(key, code);
  return got;
}

/** The raising half's refusal: named in the case, and the tact line saying so. */
export function caseRefuser(
  account: Account,
  post: Post,
): (source: Row, raw: string) => Promise<string> {
  return async (source, raw) => {
    const fate = await refuseRow(source, raw, account, post);
    if (fate === "told") return words(ORCHESTRA).caseRefused(raw);
    return fate === "already" ? words(ORCHESTRA).caseRefusedAlready(raw) : raw;
  };
}

/** The account of the launchers' key. */
export const accountOfLaunchers = (ls: Launchers): Account => ({
  id: ls.accountId ?? "",
  handle: ls.account,
});

/** A launch that took the call and refused after it (the harness did not rise, #7523): its
 * code is named once — the row remembers it. */
export async function refuseTaken(
  runs: Record<string, Run>,
  account: Account,
  post: Post,
  led: readonly string[],
): Promise<void> {
  for (const r of Object.values(runs)) {
    const why = r.end?.why ?? r.why;
    if (r.state !== "refused" || r.case_refused || !why || !led.includes(r.realm)) continue;
    if (!refusable(why)) continue;
    const got = await refuseRow({ ...r }, why, account, post);
    if (got) r.case_refused = refusalCode(why);
  }
}
