// The one place that knows the head of a git command (graph @nks/nks-dev, nodes #14597, #9319):
// assignments, `git`, its global options, the subcommand. Both judges ask it — of the stage before
// a call and of the ritual after it — so an option before the subcommand hides neither. It reads
// words of the shell, not the raw text: a value in quotes, with spaces, is one word.
import { WORD } from "./trunkpush.ts";

/** Global options whose value is the next word; `--git-dir=…` and the like carry their own. */
const VALUED = new Set([
  "-C",
  "-c",
  "--git-dir",
  "--work-tree",
  "--namespace",
  "--super-prefix",
  "--config-env",
  "--attr-source",
]);
/** With one of these git answers itself and runs no subcommand. */
const ANSWERS =
  /^(?:-h|--help|-v|--version|--exec-path|--html-path|--man-path|--info-path|--list-cmds=.*)$/;
const ASSIGNED = /^[A-Za-z_][A-Za-z0-9_]*=/;
/** Between two words: blanks and a line carried on. Anything else is no word — an open quote. */
const BLANK = /^(?:\s|\\\n)*$/;

/** The words of one command, each with where it ends; cut at the first that cannot be read. */
function* read(text: string): Generator<{ word: string; at: number; end: number }> {
  let end = 0;
  for (const m of text.matchAll(WORD)) {
    if (!BLANK.test(text.slice(end, m.index))) return;
    end = m.index + m[0].length;
    yield { word: m[0], at: m.index, end };
  }
}

/** The command from its program on, past `env` and assignments; "" — there is none. */
export function program(text: string): string {
  for (const { word, at } of read(text))
    if (word !== "env" && !ASSIGNED.test(word)) return text.slice(at);
  return "";
}

/** The subcommand git is asked to run and the run of its arguments; null — not a git command. */
export function gitCommand(text: string): { sub: string; args: string } | null {
  const command = program(text);
  let [first, value] = [true, false];
  for (const { word, end } of read(command)) {
    if (first) {
      if (word !== "git") return null;
      first = false;
    } else if (value) value = false;
    else if (VALUED.has(word)) value = true;
    else if (ANSWERS.test(word)) return null;
    else if (!word.startsWith("-")) return { sub: word, args: command.slice(end) };
  }
  return null;
}

/** The arguments, when the command runs this very subcommand. */
export function gitArgs(text: string, sub: string): string | null {
  const g = gitCommand(text);
  return g?.sub === sub ? g.args : null;
}
