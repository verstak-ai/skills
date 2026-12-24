// The call's open share at a clean exit or during sleep (#10995, #14725), with the reason the
// judgment rests on (#12941, case №6456 [50]): the row carries it, so a later case reads it from
// the registry alone.
import type { CaseEntry } from "./orchestra-case-read.ts";
import type { Run } from "./orchestra-run-types.ts";

/** The share's judgment onto the row: open, not, or unknown (not read), and why. */
export function judgeShare(r: Run, open: boolean | "unknown", why: string): void {
  r.share_judgment = { open, why, at: new Date().toISOString() };
}

/** Open or not, and why: the open line, ask or invite by its number, or what closed it. */
export function shareJudgment(
  entries: CaseEntry[],
  seats: string[],
  karta?: string,
): { open: boolean; why: string } {
  const own = new Set(seats);
  const progress = new Map<string, CaseEntry>();
  for (const e of entries) {
    if (e.kind !== "progress" || !e.author_standing_id || !own.has(e.author_standing_id)) continue;
    if (!e.key || !e.verdict) throw new Error("invalid_progress_line");
    const previous = progress.get(e.key);
    if (!previous || previous.n < e.n) progress.set(e.key, e);
  }
  const continued = (line: CaseEntry): CaseEntry | undefined =>
    entries.find(
      (e) =>
        e.kind === "progress" &&
        e.key === line.key &&
        e.n > line.n &&
        !!e.author_standing_id &&
        !own.has(e.author_standing_id),
    );
  const openPartial = [...progress.values()].find((e) => e.verdict === "partial" && !continued(e));
  if (openPartial)
    return { open: true, why: `partial line ${openPartial.key} open (${openPartial.n})` };
  for (const e of entries) {
    if (e.kind === "ask") {
      const toUs =
        (!!e.to_standing_id && own.has(e.to_standing_id)) ||
        (!!karta && e.to_karta_node_id === karta);
      const fromUs = !!e.author_standing_id && own.has(e.author_standing_id);
      if (toUs && !entries.some((a) => a.kind === "answer" && a.in_reply_to === e.n))
        return { open: true, why: `ask to the call unanswered (${e.n})` };
      if (fromUs && !entries.some((a) => a.kind === "answer" && a.in_reply_to === e.n))
        return { open: true, why: `ask of the call unanswered (${e.n})` };
    }
    if (
      e.kind === "invite" &&
      e.to_standing_id &&
      own.has(e.to_standing_id) &&
      !entries.some((a) => a.kind === "joined" && a.in_reply_to === e.n)
    )
      return { open: true, why: `invite to the seat not joined (${e.n})` };
  }
  const last = [...progress.values()].sort((a, b) => b.n - a.n)[0];
  const carried = [...progress.values()]
    .filter((e) => e.verdict === "partial")
    .map((e) => ({ line: e, entry: continued(e) }))
    .find((e) => e.entry);
  return {
    open: false,
    why: carried
      ? `line ${carried.line.key} continued by another seat (${carried.entry?.n})`
      : last
        ? `line ${last.key} closed ${last.verdict} (${last.n})`
        : "no line",
  };
}

export const hasOpenShare = (entries: CaseEntry[], seats: string[], karta?: string): boolean =>
  shareJudgment(entries, seats, karta).open;
