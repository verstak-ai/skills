// The command's directory in PATH on macOS and Linux (#14570, @nks/nks-dev): a block between marks in
// the shell's own file. Everything else in the file stays byte for byte — it is read as latin1, so
// bytes of any encoding go through — and a link to a person's dotfiles is written through, not
// replaced.
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { basename, delimiter, join, resolve } from "node:path";

import { record, replace } from "../bridge/homewriter.ts";
import { COMMAND } from "../delivery/index.ts";
import { readHomeLedger, type ShellEdit } from "../shared/homeledger.ts";
import { clearTemps } from "../shared/skillledger.ts";
import { SHIM_MARK } from "./shim.ts";

const BEGIN = `# >>> ${COMMAND} >>>`;
const END = `# <<< ${COMMAND} <<<`;
export const SHELL_BLOCK = `${BEGIN}
case ":$PATH:" in
  *":$HOME/.local/bin:"*) ;;
  *) export PATH="$HOME/.local/bin:$PATH" ;;
esac
${END}
`;
/** The line a person adds by hand. */
export const PATH_LINE = 'export PATH="$HOME/.local/bin:$PATH"';
export const FISH_FILE = `# ${SHIM_MARK}
contains -- "$HOME/.local/bin" $PATH; or set -gx PATH "$HOME/.local/bin" $PATH
`;

/** Where the block stands in the text; a begin without an end — "torn". */
function blockIn(text: string): { at: number; end: number } | "torn" | null {
  const at = text.search(new RegExp(`^${BEGIN}$`, "m"));
  if (at < 0) return null;
  const close = text.indexOf(`${END}`, at);
  if (close < 0) return "torn";
  const end = close + END.length;
  return { at, end: text[end] === "\n" ? end + 1 : end };
}

/** The text with the block, once. The same text — the block stands; null — a torn one does. */
export function withBlock(text: string): { text: string; newline: boolean } | null {
  const found = blockIn(text);
  if (found === "torn") return null;
  if (found)
    return { text: text.slice(0, found.at) + SHELL_BLOCK + text.slice(found.end), newline: false };
  const newline = !!text && !text.endsWith("\n");
  return { text: text + (newline ? "\n" : "") + SHELL_BLOCK, newline };
}

/** The text without the block as it was laid; "edited" — the person changed what is between the marks. */
export function withoutBlock(text: string, laid: ShellEdit): string | "absent" | "edited" {
  const found = blockIn(text);
  if (!found) return "absent";
  if (found === "torn" || text.slice(found.at, found.end).trimEnd() !== laid.block.trimEnd())
    return "edited";
  const before = text.slice(0, found.at);
  const after = text.slice(found.end);
  return (laid.newline && !after ? before.replace(/\n$/, "") : before) + after;
}

/**
 * The files the person's shell reads in every terminal. zsh — .zshenv, the one file it reads for any
 * run: of $ZDOTDIR when the variable comes from outside, of the home when it does not, or when that
 * very file sets it. Which it is cannot be told from inside a terminal, so both get the block —
 * a new shell reads one of them, and the block adds nothing twice. bash — .bashrc (a terminal window on Linux) and the first login file that stands (a
 * terminal window on macOS, ssh). fish — a file of its own in conf.d. Other shells — null.
 */
export function shellFiles(
  shell = process.env.SHELL || userInfo().shell || "",
): { fish: boolean; files: string[] } | null {
  const at = (name: string): string => join(homedir(), name);
  const name = basename(shell);
  if (name === "zsh") {
    const dot = process.env.ZDOTDIR?.trim();
    const dirs = dot && existsSync(dot) ? [homedir(), resolve(dot)] : [homedir()];
    return { fish: false, files: [...new Set(dirs)].map((d) => join(d, ".zshenv")) };
  }
  const login = [".bash_profile", ".bash_login", ".profile"].map(at);
  if (name === "bash")
    return {
      fish: false,
      files: [at(".bashrc"), login.find((p) => existsSync(p)) ?? at(".profile")],
    };
  if (["sh", "dash", "ksh"].includes(name)) return { fish: false, files: [at(".profile")] };
  const config = process.env.XDG_CONFIG_HOME?.trim() || at(".config");
  if (name === "fish")
    return { fish: true, files: [join(config, "fish", "conf.d", `${COMMAND}.fish`)] };
  return null;
}

export const inPath = (dir: string, path = process.env.PATH ?? ""): boolean =>
  path.split(delimiter).some((p) => p && resolve(p) === resolve(dir));

/** Put the block into one file; under the writer's lock. */
export function layBlock(file: string): "written" | "same" | "torn" | "edited" {
  const made = !existsSync(file);
  const target = made ? file : realpathSync(file);
  const was = made ? "" : readFileSync(target, "latin1");
  const next = withBlock(was);
  if (!next) return "torn";
  const known = readHomeLedger().path.find(
    (e): e is ShellEdit => e.kind === "shell" && e.file === file,
  );
  const found = blockIn(was);
  if (found && found !== "torn") {
    const block = was.slice(found.at, found.end).trimEnd();
    // Between the marks stands neither this block nor the one that was laid: the person's.
    if (![SHELL_BLOCK, known?.block].some((b) => b?.trimEnd() === block)) return "edited";
  }
  if (next.text === was && known) return "same";
  record((l) => {
    const before = l.path.find((e): e is ShellEdit => e.kind === "shell" && e.file === file);
    const newline = next.newline || before?.newline;
    l.path = l.path.filter((e) => e !== before);
    const more = {
      ...(newline ? { newline } : {}),
      ...(made || before?.made ? { made: true } : {}),
    };
    l.path.push({ kind: "shell", file, block: SHELL_BLOCK, ...more });
  });
  if (next.text === was) return "same";
  replace(target, Buffer.from(next.text, "latin1"), made ? 0o644 : statSync(target).mode & 0o777);
  return "written";
}

/** Take the block away; a file this delivery made and nobody added to goes whole. */
export function dropBlock(edit: ShellEdit, remove: (path: string) => void) {
  const stands = existsSync(edit.file);
  const target = stands ? realpathSync(edit.file) : edit.file;
  clearTemps(target); // a write broken before its rename
  if (!stands) return "absent";
  const next = withoutBlock(readFileSync(target, "latin1"), edit);
  if (next === "absent" || next === "edited") return next;
  if (edit.made && !next) remove(edit.file);
  else replace(target, Buffer.from(next, "latin1"), statSync(target).mode & 0o777);
  return "removed";
}
