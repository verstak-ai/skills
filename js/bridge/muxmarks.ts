// Tact lines that carried a human mark (graph @nks/nks-dev, nodes #12604, #12635). The api
// refuses a tick line by an error frame naming `channel_id` and `sub` (mux_sub.rs), and the
// line's `standing_id` when the line named one (an api after 0.218.1). With the seat named,
// only that seat's marks sent under the sub go back to pending and only its busy line and usage
// go again. Without it a refusal is never pinned on one mark: every mark sent under that sub,
// any age, goes back to pending (the next register carries it; a duplicate is harmless, the
// server keeps the greatest), and the busy line and usage of each seat that went under it go
// again once, without the mark and never older than what went for it since.
import { type TickEntry } from "./muxtick.ts";

/** Marks kept per sub: the newest are enough to put back to pending. */
const MARKS_MAX = 64;

export interface Marks {
  /** A line went on the wire under the seat `key`. */
  sent(e: TickEntry, key: string): void;
  /**
   * A refusal under `sub` (absent or unknown — every sub of the channel): out of the record.
   * `seat` — the seat key of the refused line when the frame named its standing_id: that seat only.
   */
  refused(
    channel: string,
    sub?: string,
    seat?: string,
  ): { marks: string[]; rows: [string, TickEntry][] };
  drop(channel: string): void;
}

/** `subOf` — the subscription a channel's lines go under now. */
export function createMarks(subOf: (channel: string) => string | null): Marks {
  /** `${channel}\n${sub}` → the marks sent under it, each with its seat key. */
  const marks = new Map<string, { mark: string; seat: string }[]>();
  /** Seat key → its marked lines' numbers, merged (the newer wins), and the subs they went under. */
  const seats = new Map<string, { row: TickEntry; subs: Set<string> }>();
  const subKey = (channel: string, sub: string | null): string => `${channel}\n${sub ?? ""}`;
  const ofChannel = <T>(m: Map<string, T>, channel: string, has: (k: string, v: T) => boolean) =>
    [...m].filter(([k, v]) => k.startsWith(`${channel}\n`) && has(k, v));
  return {
    sent(e, key) {
      const { pulse: _p, person_said_at: mark, person_tracked: _t, ...row } = e;
      const was = seats.get(key);
      if (!mark) {
        if (was && typeof e.status === "string") delete was.row.status;
        if (was && e.usage) delete was.row.usage;
        return;
      }
      const sub = subKey(e.channel_id, subOf(e.channel_id));
      const list = [...(marks.get(sub) ?? []), { mark, seat: key }].slice(-MARKS_MAX);
      marks.set(sub, list);
      seats.set(key, { row: { ...was?.row, ...row }, subs: new Set([...(was?.subs ?? []), sub]) });
    },
    refused(channel, sub, seat) {
      const named = sub === undefined ? null : subKey(channel, sub);
      const known = !!named && marks.has(named);
      const hit = ofChannel(marks, channel, (k) => !known || k === named);
      const ours = (s: string): boolean => seat === undefined || s === seat;
      const back: string[] = [];
      for (const [k, list] of hit) {
        back.push(...list.filter((x) => ours(x.seat)).map((x) => x.mark));
        // The sub stays known: a repeat touches it only.
        marks.set(
          k,
          list.filter((x) => !ours(x.seat)),
        );
      }
      const subs = new Set(hit.map(([k]) => k));
      const went = ofChannel(
        seats,
        channel,
        (k, s) => ours(k) && [...s.subs].some((x) => subs.has(x)),
      );
      for (const [k] of went) seats.delete(k);
      return { marks: back, rows: went.map(([k, s]) => [k, s.row]) };
    },
    drop(channel) {
      for (const [k] of ofChannel(marks, channel, () => true)) marks.delete(k);
      for (const [k] of ofChannel(seats, channel, () => true)) seats.delete(k);
    },
  };
}
