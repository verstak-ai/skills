// The title of a bb thread (graph @nks/nks-dev, #14523): the role's name and what the case is
// about, for the person reading bb's list. It names no call and is not unique — a launch is never
// recognized by it (orchestra-bb-threads.ts).

/** bb 0.52.0 sets no bound of its own; past this the list shows nothing more anyway. */
const TITLE_MAX = 200;

// Controls, line and paragraph separators, bidi marks; the joiner inside an emoji stays.
const UNSEEN = /[\p{Cc}\u2028\u2029\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/gu;

const line = (v: unknown): string =>
  typeof v === "string" ? v.replace(UNSEEN, " ").replace(/\s+/g, " ").trim() : "";

/** `<role> · <opening>` of the raise queue's row; an api without karta_name — `#<seq>`. */
export function bbTitle(row: Record<string, unknown>): string {
  const role = line(row.karta_name) || `#${Number(row.karta)}`;
  const chars = [...[role, line(row.zachin)].filter(Boolean).join(" · ")];
  return chars.length > TITLE_MAX
    ? `${chars
        .slice(0, TITLE_MAX - 1)
        .join("")
        .trimEnd()}…`
    : chars.join("");
}
