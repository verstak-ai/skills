// Single-pass push target, tag-only, and delete-only argument parsing plus trunk detection
// (graph @nks/nks-dev, nodes #8362, #11443, #13194).
import { execFileSync } from "node:child_process";

const TRUNK = /^(?:refs\/heads\/)?(?:main|master)$/;
const TAG_REFSPEC = /^\+?refs\/tags\/[^:]+(?::refs\/tags\/[^:]+)?$/;
/** A ref line of git's push report: its flag (` `, `*`, `+`; `-` prints no `from -> to`), summary, `from -> to`. */
const REF_LINE = /^ ([ *+-]) \S+(?: \S+)*? +\S+ -> (\S+)/gm;

/** A word of the shell: whole quotes, with the blanks in them, are one word. */
export const WORD = /(?:\\.|'[^']*'|"(?:[^"\\]|\\.)*"|[^\s'"\\])+/g;
/** A shell argument run split into words. */
export const words = (args: string): string[] => args.match(WORD) ?? [];

/** git in the directory: its trimmed output, "" on any failure. */
export function git(cwd: string, ...a: string[]): string {
  try {
    const stdio: ("ignore" | "pipe")[] = ["ignore", "pipe", "ignore"];
    return execFileSync("git", a, { cwd, encoding: "utf8", stdio, windowsHide: true }).trim();
  } catch {
    return "";
  }
}

export interface PushArgs {
  targets: string[] | null;
  tagOnly: "tag" | "bare" | "no";
  deleteOnly: boolean;
}

/** Single-pass parse of a push's arguments for trunk destinations, tag-only, and delete-only checks. */
export function parsePushArgs(args: string): PushArgs {
  const pos: string[] = [];
  let [skip, quoted, all, tags, follow, del] = [false, false, false, false, false, false];
  for (const t of words(args)) {
    if (skip) skip = false;
    else if (/^[0-9]*(?:>>?|<|>&)$/.test(t)) skip = true;
    else if (/^[0-9]*(?:>>?|<|>&)/.test(t)) continue;
    else if (/['"\\$`]/.test(t)) quoted = true;
    else if (/^--(?:all|mirror)(?:=|$)/.test(t)) all = true;
    else if (t === "--tags") tags = true;
    else if (/^--(?:follow-tags(?:=|$)|tags=)/.test(t)) follow = true;
    else if (t === "-d" || t === "--delete" || t.startsWith("--delete=")) del = true;
    else if (/^(?:-o|--push-option|--receive-pack|--exec|--repo)$/.test(t)) skip = true;
    else if (!t.startsWith("-")) pos.push(t);
  }
  const refs = pos.slice(1);
  const nonTag: string[] = [];
  const dests: string[] = [];
  let danglingTag = false;
  for (const r of refs) {
    if (danglingTag) danglingTag = false;
    else if (r === "tag") danglingTag = true;
    else {
      if (!TAG_REFSPEC.test(r)) nonTag.push(r);
      const s = r.replace(/^\+/, "");
      if (!s.startsWith(":") || s.length === 1) dests.push(s.split(":").at(-1) || "HEAD");
    }
  }
  const tagOnly: "tag" | "bare" | "no" =
    quoted || all || follow || del
      ? "no"
      : !danglingTag && !nonTag.length && (refs.length > 0 || tags)
        ? "tag"
        : refs.length === 1 && !tags && /^(?!refs\/|tag$)[^:+]+$/.test(refs[0] ?? "")
          ? "bare"
          : "no";
  const deleteOnly =
    !(all || tags || follow) &&
    (del ||
      (!quoted && !danglingTag && nonTag.length > 0 && nonTag.every((r) => /^\+?:[^:]+$/.test(r))));
  const targets = quoted || all ? null : del ? [] : refs.length ? dests : ["HEAD"];
  return { targets, tagOnly, deleteOnly };
}

/** Whether a branch name is the trunk. */
export const isTrunk = (branch: string): boolean => TRUNK.test(branch);

/** Whether a refspec of the push names the trunk itself (not HEAD). */
export const namesTrunk = (runs: string[]): boolean =>
  runs.some((args) => (parsePushArgs(args).targets ?? []).some((r) => TRUNK.test(r)));

/**
 * The flags of the ref lines of git's push report — ` ` a ref updated, `+` forced, `*` new on the
 * remote. A deleted ref prints no `from -> to` and is not among them; no report — none.
 */
export const refFlags = (output: string): string[] =>
  [...output.matchAll(REF_LINE)].map((m) => m[1] ?? "");

/** A line that looks like a ref line — a flag, a blank, then `from -> to`, a `[…]` summary or a hash range. */
const REF_LIKE = /^ ?[ *+\-!=][\t ](?=.* -> |\s*\[|\s*[0-9a-f]{4,}\.\.)/;
const DELETED_LINE = /^\s*- \[deleted\][\t ]+\S+/;
const ONE_REF_LINE = new RegExp(REF_LINE.source);

/**
 * Lines of the report that look like ref lines but REF_LINE did not take — cut short, set off by
 * a tab: what they name is unknown, so no outcome is drawn from the readable ones alone (#11443).
 */
export const unreadRefLines = (output: string): number =>
  output
    .split("\n")
    .filter((l) => REF_LIKE.test(l) && !DELETED_LINE.test(l) && !ONE_REF_LINE.test(l)).length;

/**
 * Whether a push (its argument runs, what it printed) went to the trunk; null — not knowable. A
 * quiet push prints no report, and the session's folder need not be where it ran: with no refspec
 * naming the trunk and that folder on the trunk, either word could be false — none is said.
 */
export function toTrunk(
  runs: string[],
  output: string,
  cwd: string | null,
  quiet = false,
): boolean | null {
  const printed = [...output.matchAll(REF_LINE)].map((m) => m[2] ?? "");
  if (printed.length) return printed.some((r) => TRUNK.test(r));
  const branch = (): string => (cwd ? git(cwd, "symbolic-ref", "--short", "-q", "HEAD") : "");
  if (quiet) return namesTrunk(runs) ? true : isTrunk(branch()) ? null : false;
  return runs.some((args) =>
    (parsePushArgs(args).targets ?? []).some((r) => TRUNK.test(r === "HEAD" ? branch() : r)),
  );
}
