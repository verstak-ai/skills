// A frame's text with nothing addressed to the seat (graph @nks/nks-dev, nodes #9345, #6574):
// case count lines only, each saying none of the records is the seat's, under a stale batch's
// head or none. Read back from the words the delivery writes them with (frame-text.ts,
// stalebatch.ts), whitespace aside: the watchdog wraps long lines (watchdog.ts wrapLines).
import {
  FRAME_COLLAB,
  FRAME_LAYOUT,
  FRAME_MARK,
  FRAME_TEXT,
  LANGS,
  LAYOUT_HEAD,
  ROOM,
  STALE,
} from "../delivery/index.ts";
import { withoutHintBlock } from "./hints.ts";

const flat = (s: string): string => s.replace(/\s+/g, "");
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Placeholders the words are called with, then read back as patterns. */
const HEAD = "\u0001";
const ARGS = "\u0002";
const N = 1234567;
const NUM = new RegExp(String(N), "g");
/**
 * A quoted value of the history call, read back quoted or bare: earlier bridges printed room and
 * since as bare numbers, this one quotes them (#335) — a queued old count line stays quiet.
 */
const eitherQuote = (pattern: string, value: string): string =>
  pattern.replaceAll(`="${value}"`, `="?${value}"?`);

/** The history call of one case, by the case tool or by the secretary (#14848). */
const historyCall = (lang: (typeof LANGS)[number]): string =>
  `(?:${[FRAME_TEXT[lang], FRAME_COLLAB[lang]]
    .map((W) =>
      eitherQuote(esc(flat(W.caseHistory(ARGS, N))), String(N))
        .replace(ARGS, `[^()]*`)
        .replace(NUM, String.raw`-?\d+`),
    )
    .join("|")})`;

function countLine(lang: (typeof LANGS)[number]): string {
  const T = FRAME_TEXT[lang];
  const C = FRAME_COLLAB[lang];
  const call = historyCall(lang);
  const cases = `(?:${call}(?:;${call})*|${esc(flat(T.myCases()))}|${esc(flat(C.myCases()))})`;
  const count = esc(flat(T.count(HEAD, N, 0)))
    .replace(HEAD, ".+?")
    .replace(NUM, String.raw`\d+`);
  return `${count}[^()]*?${esc(flat(T.noneYours()))}${esc(flat(T.inFull(ARGS))).replace(ARGS, cases)}\\.`;
}

const head = (lang: (typeof LANGS)[number]): string[] =>
  [false, true]
    .flatMap((legacy) => [STALE[lang].head(1, 1, legacy), STALE[lang].head(2, 1, legacy)])
    .map((h) => esc(flat(h)).replace(/\d+/g, String.raw`\d+`));

const LINE = `(?:${LANGS.map(countLine).join("|")})`;
const QUIET = new RegExp(`^(?:${LANGS.flatMap(head).join("|")})?(?:${LINE})+$`);

function compact(lang: (typeof LANGS)[number]): string {
  const T = FRAME_TEXT[lang];
  const realm = String.raw`(?:\(realm="(?:[^"\\]|\\.)*"\))?`;
  const caseHead =
    esc(flat(ROOM[lang].case(HEAD))).replace(HEAD, "[^«»():;]+") + realm + "(?:«[^»]*»)?";
  const count = esc(flat(T.count(HEAD, N, 0)))
    .replace(HEAD, caseHead)
    .replace(NUM, String.raw`\d+`);
  const gone = esc(flat(T.supersededLines(N))).replace(NUM, String.raw`\d+`);
  const C = FRAME_COLLAB[lang];
  const history = esc(flat(T.inFull(ARGS))).replace(ARGS, () => historyCall(lang));
  const rawTemplate = ["N", "S"].reduce(
    (p, v) => eitherQuote(p, v),
    esc(flat(T.inFull(T.caseHistory('realm=R, action="history", room="N"', "S")))),
  );
  const template = `${rawTemplate}|${esc(flat(T.inFull(C.caseHistory('realm=R, room="N"', "S"))))}`;
  const fallback = `${esc(flat(T.inFull("")))}|${esc(flat(T.inFull(C.myCases())))}`;
  const cursor = String.raw`·realm="(?:[^"\\]|\\.)*",since=\d+`;
  const line = `${count}(?:${gone})?`;
  return `(?:${line}(?:${cursor})?;(?:${history}|${fallback})\\.|(?:${line}(?:${cursor})?){2,}(?:${template}|${fallback})\\.)`;
}

const COMPACT = new RegExp(
  `^(?:${LANGS.flatMap(head).join("|")})?(?:${LANGS.map(compact).join("|")})$`,
);

// A server card snapshot is context, not another wake-up (#10167), its card lines too (#11419).
const CARDS = new RegExp(
  `(?:${LANGS.flatMap((lang) => {
    const T = FRAME_TEXT[lang];
    const count = [false, true].flatMap((legacy) => [
      esc(flat(T.openCards(null, null, false, legacy))),
      esc(flat(T.openCards(null, null, true, legacy))),
      esc(flat(T.openCards(N, null, false, legacy))).replace(NUM, String.raw`\d+`),
      esc(flat(T.openCards(N, ARGS, false, legacy)))
        .replace(NUM, String.raw`\d+`)
        .replace(ARGS, String.raw`[0-9T:.+Z-]+`),
    ]);
    const askers: [string | null, number | null][] = [
      [ARGS, N],
      [ARGS, null],
      [null, N],
      [null, null],
    ];
    const card = askers.map(([standing, karta]) =>
      esc(
        flat(
          T.openCard({ room: `№${N}${HEAD}`, entry: N, key: ARGS, standing, karta, askedAt: ARGS }),
        ),
      )
        .replace(NUM, String.raw`\d+`)
        .replace(HEAD, String.raw`(?:\(realm="(?:[^"\\]|\\.)*"\))?`)
        .replaceAll(ARGS, ".+?"),
    );
    const malformed = esc(flat(T.cardsMalformed(N))).replace(NUM, String.raw`\d+`);
    return [`(?:${count.join("|")})(?:${card.join("|")})*(?:${malformed})?`];
  }).join("|")})$`,
);

const unmarked = (text: string): string => {
  const t = flat(text);
  return t.startsWith(FRAME_MARK) ? t.slice(FRAME_MARK.length) : t;
};

/** The sections layout (frame-layout.ts) names what is the seat's by the title of its section; the platform's wake-ups are addressed to it too (#14710). */
const MINE = new Set(
  LANGS.flatMap((l) => [
    FRAME_LAYOUT[l].urgent(),
    FRAME_LAYOUT[l].platform(),
    FRAME_LAYOUT[l].yours(),
  ]),
);

/** A frame's text (under the delivery's mark or not) that addresses nothing to the seat. */
export function quiet(text: string): boolean {
  if (text.trimStart().startsWith(LAYOUT_HEAD)) return !text.split("\n").some((l) => MINE.has(l));
  const whole = unmarked(text);
  // The missed-hints block closes a wake's text: context it rides, not an address — told by its
  // seal, never by a word that only starts like its head (hints.ts withoutHintBlock).
  const body = unmarked(withoutHintBlock(text));
  const withoutCards = body.replace(CARDS, "");
  return (
    (withoutCards !== whole && !withoutCards) ||
    QUIET.test(withoutCards) ||
    COMPACT.test(withoutCards)
  );
}
