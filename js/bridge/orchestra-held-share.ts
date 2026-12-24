// What a stopped run still holds and whether it waits for anyone (graph @nks/nks-dev, #14774): the
// pulse tells a unit asleep with nothing to wake it from one waiting for another's answer. The
// share's judgment (orchestra-case-share.ts) decides the run's life and names one reason; here
// both sides are read at once. Read once per state of the sleep: kept on the row under its mark.
import { type CaseEntry, readCaseHistory, readCaseStatus } from "./orchestra-case-read.ts";
import { callSeats } from "./orchestra-dsh-reinvite.ts";
import type { HeldShare, Run } from "./orchestra-run-types.ts";
import { log } from "./streams.ts";

/** The seats' open taken line (the latest), and whether they wait for an answer or a term. */
export function heldShare(
  entries: CaseEntry[],
  seats: readonly string[],
  now = Date.now(),
): Omit<HeldShare, "mark"> {
  const own = new Set(seats);
  const ours = (e: CaseEntry): boolean => !!e.author_standing_id && own.has(e.author_standing_id);
  // The last line of each key, whoever wrote it: another seat's goes on with ours.
  const last = new Map<string, CaseEntry>();
  for (const e of entries) if (e.kind === "progress" && e.key) last.set(e.key, e);
  const open = [...last.values()].filter((e) => ours(e) && e.verdict === "partial");
  const answered = new Set(entries.filter((e) => e.kind === "answer").map((e) => e.in_reply_to));
  const asked = entries.some((e) => e.kind === "ask" && ours(e) && !answered.has(e.n));
  const terms = open.flatMap((e) => (e.due && Date.parse(e.due) > now ? [Date.parse(e.due)] : []));
  const line = open.at(-1);
  return {
    ...(line?.key ? { key: line.key } : {}),
    waits: asked || terms.length > 0,
    // A wait by a term alone ends with it: the share is read again then.
    ...(!asked && terms.length ? { until: Math.min(...terms) } : {}),
  };
}

const markOf = (r: Run): string =>
  r.state === "dormant" ? `${r.dormant?.since}|${r.dormant?.cursor}` : `end|${r.end?.at}`;

/** The row's held share as of now, read when its state moved since; null — unread, asked again. */
export async function readHeld(
  base: string,
  token: string,
  r: Run,
  now = Date.now(),
): Promise<HeldShare | null> {
  const mark = markOf(r);
  // An ended run's line may be carried on by another seat at any moment; a held nothing stays so.
  const settled =
    r.held?.mark === mark &&
    (r.state === "dormant" ? !r.held.until || r.held.until > now : !r.held.key);
  if (settled) return r.held ?? null;
  try {
    const open = (await readCaseStatus(base, token, r.room)) === "open";
    const { entries } = open ? await readCaseHistory(base, token, r.room) : { entries: [] };
    r.held = { mark, ...heldShare(entries, callSeats(r), now) };
    return r.held;
  } catch (e) {
    log(`what the run of invite ${r.invite} holds is unread: ${(e as Error).message}`);
    return null;
  }
}
