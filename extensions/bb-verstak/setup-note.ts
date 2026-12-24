// The notification of an outcome nobody asked for: the very action in a few words, the rest is in
// `status`. The codes are the core's contract (js/cli/README.md); one not known here is named as is.
import { homedir } from "node:os";
import { NODE_MIN, PRODUCT, TITLE, type DoorEvent, type Lang, type Outcome } from "./door/index.ts";

/** BB cuts a notification's body at 180 characters: the way to the rest must not be cut off. */
const BODY_MAX = 180;
const PATH_MAX = 60;

interface NoteWords {
  title: Record<"done" | "partial" | "person" | "network" | "refused", string>;
  /** What to do, by the code of a failure or of an unfinished step. */
  act: Readonly<Record<string, (path: string) => string>>;
  other: (code: string, path: string) => string;
  again: string;
  release: (code: string) => string;
  node: string;
  signIn: string;
  itself: (why: string) => string;
  newer: string;
  more: (n: number) => string;
  rest: string;
}

const W: Readonly<Record<Lang, NoteWords>> = {
  en: {
    title: {
      done: `${TITLE.en} is installed`,
      partial: `${TITLE.en} is not installed whole`,
      person: `${TITLE.en} is not installed: it needs you`,
      network: `The installation of ${TITLE.en} is not finished`,
      refused: `${TITLE.en} is not installed`,
    },
    act: {
      home_link: (p) => `remove the link you made: ${p}`,
      home_foreign: (p) => `remove the foreign file ${p}`,
      record: (p) => `remove the unreadable file ${p}`,
      write: (p) => `check the disk space and the rights: ${p}`,
      "command.foreign": (p) => `remove or rename the foreign file ${p}`,
      "path.unknown": () => "add the command's directory to PATH yourself",
      "path.torn": (p) => `remove what is left of ${TITLE.en}'s block in ${p}`,
      "path.edited": (p) => `you changed ${TITLE.en}'s block in ${p}: check that the ${PRODUCT} command is seen`,
      "skills.foreign": (p) => `free the taken skill names in ${p}`,
    },
    other: (code, path) => `it needs your decision (${code})${path && `: ${path}`}`,
    again: `finish it: bb ${PRODUCT} setup`,
    release: (code) => `the downloaded file did not pass the check (${code})`,
    node: `install Node ${NODE_MIN} or newer: https://nodejs.org/`,
    signIn: `sign in: bb ${PRODUCT} login`,
    itself: (why) => `${why}; the plugin will repeat it itself`,
    newer: "the core is newer than the plugin, which did not understand its answer",
    more: (n) => ` (and ${n} more)`,
    rest: `More: bb ${PRODUCT} status`,
  },
};

/** The end of a long path tells more than its beginning. */
function short(path: string | undefined): string {
  const home = homedir();
  const p = path?.startsWith(home) ? `~${path.slice(home.length)}` : (path ?? "");
  return p.length > PATH_MAX ? `…${p.slice(1 - PATH_MAX)}` : p;
}

/** The events that left something undone; a new terminal window is no such thing. */
const undone = (o: Outcome): DoorEvent[] =>
  o.events.filter((e) => (e.event === "failed" || e.event === "step") && e.needs && e.needs !== "new_terminal");

function action(o: Outcome, w: NoteWords): string {
  if (o.kind === "done") return w.signIn;
  if (o.kind === "node") return w.node;
  // What the person has to decide goes before what a repeat will do.
  const left = undone(o).sort((a, b) => Number(b.needs === "person") - Number(a.needs === "person"));
  const [first] = left;
  if (o.kind === "network") return w.itself(o.why ?? first?.code ?? "");
  if (!first) return o.foreign.length ? w.newer : (o.why ?? `exit code ${o.exit}`);
  const more = left.length > 1 ? w.more(left.length - 1) : "";
  if (first.needs === "node") return w.node;
  if (first.needs === "release") return w.release(first.code);
  if (first.needs === "retry") return w.again + more;
  return (w.act[first.code]?.(short(first.path)) ?? w.other(first.code, short(first.path))) + more;
}

export function noteOf(o: Outcome, lang: Lang): { title: string; body: string } {
  const w = W[lang];
  const kind = o.kind === "node" ? "person" : o.kind;
  const title = kind in w.title ? w.title[kind as keyof NoteWords["title"]] : w.title.refused;
  const room = BODY_MAX - w.rest.length - 2;
  const said = action(o, w);
  const clipped = said.length > room ? `${said.slice(0, room - 1)}…` : said;
  return { title, body: `${clipped[0]?.toUpperCase() ?? ""}${clipped.slice(1)}. ${w.rest}` };
}
