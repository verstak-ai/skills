// The push and merge rituals judged by outcome, not by form (graph @nks/nks-dev, node #9319,
// section RITUALS): the same rule the bootstrap's hook samples carry in jq, here once for the
// delivery's hooks of every harness. A command is found as a command, help and --auto never
// wake, the exit status speaks only for the last command of a chain or one before &&, a visible
// refusal vetoes, a push of tags or deletions only is no branch for review; a quiet push is
// judged by the state of git in the session's directory; a push to the trunk ships (#8362); a
// repeated push into an open PR wakes with one line (#11443).
import { gitArgs, gitCommand } from "./gitcommand.ts";
import { segments } from "./ritualsegments.ts";
import {
  git,
  isTrunk,
  namesTrunk,
  parsePushArgs,
  refFlags,
  toTrunk,
  unreadRefLines,
  words,
} from "./trunkpush.ts";

const REFUSED = /^(?:fatal:|error:| ! \[(?:remote )?rejected\])/m;
/** git's report of a push that updated or created a ref (` `, `*`, `+`). */
const PUSH_REPORT = /(?:^|\n)To [^\n]+(?:\n [!=-][\t ][^\n]*)*\n [ *+][\t ]/;
/** git's report of a push that printed only deletions (`-`) and/or up-to-date (`=`) lines. */
const NOOP_REPORT = /(?:^|\n)To [^\n]+(?:\n [=-][\t ][^\n]*)+/;
const HELD = /^(?:[Ee]rror:|fatal:|GraphQL:|X )|not mergeable|merge failed/m;
const TAGS_OUT = /^(?=[\s\S]*\n [*] \[new tag\])(?![\s\S]*\n (?:[ +-] |\* (?!\[new tag\])))/;
const helps = (ws: string[]): boolean => ws.some((w) => w === "-h" || w === "--help");
const quiet = (c: ShellCall): boolean =>
  pushRuns(c).some((args) => {
    const ws = words(args);
    return !helps(ws) && ws.some((w) => w === "-q" || w === "--quiet");
  });
/** The arguments of a push; null — another command. */
const pushArgs = (text: string): string | null => gitArgs(text, "push");
/** The arguments of a forge's merge. */
const forgeMerge =
  (forge: "gh" | "fj") =>
  (text: string): string | null =>
    new RegExp(String.raw`^${forge} pr merge(?=[ \t]|$)([^]*)`).exec(text)?.[1] ?? null;
/** The trunk checked out by its name. */
function onTrunk(text: string): boolean {
  const g = gitCommand(text);
  if (g?.sub !== "checkout" && g?.sub !== "switch") return false;
  const [branch, ...rest] = words(g.args);
  return (branch === "main" || branch === "master") && !helps(rest);
}

/** One shell call as the hook sees it: the command, what it printed, its exit status if known. */
export interface ShellCall {
  command: string;
  output: string;
  exit?: number | null;
}

function ran(
  c: ShellCall,
  argsOf: (text: string) => string | null,
  noop: string,
  said: RegExp,
): boolean {
  const noops = new Set(noop.split("|"));
  const found = segments(c.command.trimEnd()).filter((s) => {
    const args = argsOf(s.text);
    return args !== null && !words(args).some((w) => noops.has(w));
  });
  if (!found.length) return false;
  const last = found.some((s) => s.next === "&&" || s.next === "");
  return ((c.exit ?? 0) === 0 && last) || said.test(c.output);
}

/** The argument runs of every push in the command. */
const pushRuns = (c: ShellCall): string[] => {
  if (!c.command.includes("push")) return [];
  return segments(c.command).flatMap(({ text }) => pushArgs(text) ?? []);
};

function tagsOnly(c: ShellCall): boolean {
  const kinds = pushRuns(c).map((a) => parsePushArgs(a).tagOnly);
  return (
    kinds.length > 0 &&
    !kinds.includes("no") &&
    (!kinds.includes("bare") || TAGS_OUT.test(`\n${c.output}`))
  );
}

function deletesOnly(c: ShellCall): boolean {
  const runs = pushRuns(c);
  return runs.length > 0 && runs.every((a) => parsePushArgs(a).deleteOnly);
}

/**
 * A quiet push lands where HEAD equals its push ref. On the trunk only when a refspec names the
 * trunk: the session's folder may sit on main while the push ran from another work tree (#8362).
 */
function quietLanded(c: ShellCall, cwd: string | null): boolean {
  if (!cwd) return false;
  const head = git(cwd, "rev-parse", "HEAD");
  const trunk = isTrunk(git(cwd, "rev-parse", "--abbrev-ref", "HEAD"));
  return (
    head !== "" && head === git(cwd, "rev-parse", "@{push}") && (!trunk || namesTrunk(pushRuns(c)))
  );
}

/**
 * A known non-zero exit of the push that ends the chain, with no report of a landed ref — it was
 * refused (#6919). Before && the exit is the last command's: a push that landed and printed its
 * report, then a failed `gh pr create`, is no refusal (case #2774 [19]).
 */
function exitRefused(c: ShellCall): boolean {
  return (
    c.exit != null &&
    c.exit !== 0 &&
    segments(c.command.trimEnd()).some((s) => {
      const args = s.next === "" ? pushArgs(s.text) : null;
      return args !== null && !helps(words(args));
    }) &&
    !PUSH_REPORT.test(c.output)
  );
}

/** Whether the call pushed a branch; cwd — the session's directory for a quiet push. */
export function pushed(c: ShellCall, cwd: string | null): boolean {
  if (
    REFUSED.test(c.output) ||
    tagsOnly(c) ||
    deletesOnly(c) ||
    (NOOP_REPORT.test(c.output) && !PUSH_REPORT.test(c.output)) ||
    exitRefused(c)
  )
    return false;
  if (ran(c, pushArgs, "-h|--help", PUSH_REPORT)) return true;
  return !c.command.includes("<<") && quiet(c) && quietLanded(c, cwd);
}

/** What the call pushed: the trunk — it shipped, the merge word speaks (#8362); a branch; nothing. */
export function pushedTo(c: ShellCall, cwd: string | null): "trunk" | "branch" | null {
  if (!pushed(c, cwd)) return null;
  const to = toTrunk(pushRuns(c), c.output, cwd, quiet(c));
  return to === null ? null : to ? "trunk" : "branch";
}

/**
 * Of a push `pushed` took: a repeated one into a branch whose PR is open — git's report names
 * refs, and every one is an update (` `) or a forced update (`+`): nothing is new on the remote,
 * so the word is one line (#11443). A new ref (`*`, the first push) is not a repeat; nor is a
 * report that names none — quiet, cut, nothing to push — or has a ref line it cannot read beside
 * the ones it can: nothing is known, the full word stays.
 */
export function pushedAgain(c: ShellCall): boolean {
  const flags = refFlags(c.output);
  if (!flags.length || unreadRefLines(c.output) > 0) return false;
  return flags.every((f) => f === " " || f === "+");
}

/** Whether the call merged: the forge's merge by outcome, or the trunk pulled. */
export function merged(c: ShellCall): boolean {
  if (HELD.test(c.output)) return false;
  const noop = "-h|--help|--auto|--disable-auto";
  return (
    ran(
      c,
      forgeMerge("gh"),
      noop,
      /(Merged|Squashed and merged|Rebased and merged) pull request/,
    ) ||
    ran(c, forgeMerge("fj"), noop, /Merged PR #/) ||
    ((c.exit ?? 0) === 0 &&
      c.command.includes("pull") &&
      (() => {
        let checkout = false;
        for (const s of segments(c.command)) {
          if (checkout && gitArgs(s.text, "pull") !== null) return true;
          if (onTrunk(s.text)) checkout = true;
          if (!["&&", ";", "\n"].includes(s.next)) checkout = false;
        }
        return false;
      })())
  );
}
