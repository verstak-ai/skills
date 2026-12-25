// What install and uninstall say (#14570, @nks/nks-dev): lines of events for a door (--json), words
// for a person. With --json stdout carries events only and the words go to stderr. The codes and
// the form of a line are the contract of the doors — README.md of this directory.
import { INSTALL, type InstallWords, type StepCode } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";

/** What the door or its person has to give before the thing can be finished. */
export type Needs = "usage" | "node" | "release" | "network" | "person" | "retry" | "new_terminal";
export type EventName = "plan" | "step" | "done" | "failed";
export interface Done {
  code: StepCode;
  path: string;
  why?: string;
}

/** Exit codes, one table for both commands. */
export const EXIT = { ok: 0, failed: 1, usage: 2, person: 3, partial: 4 } as const;

const STEP_NEEDS: Partial<Record<StepCode, Needs>> = {
  "command.foreign": "person",
  "command.failed": "person",
  "path.written": "new_terminal",
  "path.unknown": "person",
  "path.torn": "person",
  "path.edited": "person",
  "path.failed": "person",
  "opencode.failed": "retry",
  "setup.failed": "retry",
  "roles.failed": "retry",
  "skills.foreign": "person",
  "skills.failed": "retry",
  "orchestra.failed": "person",
  "auto.refused": "person",
  "auto.failed": "person",
};
/** Told to the person, and nothing of the installation is left undone. */
const WHOLE: readonly StepCode[] = ["path.written", "auto.refused"];
/** The step left something undone, and the whole is partial. */
export const incomplete = (code: StepCode): boolean => !!STEP_NEEDS[code] && !WHOLE.includes(code);

export const iw = (): InstallWords => words(INSTALL);

export interface Reporter {
  event(event: EventName, code: string, more?: { path?: string; needs?: Needs }): void;
  words(text: string): void;
  step(done: Done): void;
}

export function reporter(json: boolean): Reporter {
  const say = (text: string): void =>
    void (json ? process.stderr : process.stdout).write(`${text}\n`);
  const event: Reporter["event"] = (name, code, more = {}) => {
    if (json)
      process.stdout.write(`${JSON.stringify({ protocol: 1, event: name, code, ...more })}\n`);
  };
  return {
    event,
    words: say,
    step({ code, path, why = "" }) {
      const needs = STEP_NEEDS[code];
      event("step", code, { ...(path ? { path } : {}), ...(needs ? { needs } : {}) });
      say(iw().step(code, { path, why }));
    },
  };
}

/** Flags of the command taken from argv; `bad` — the word that is not one. */
export function flagsOf(
  argv: string[],
  plain: readonly string[],
  valued: Readonly<Record<string, RegExp>>,
): { on: Set<string>; values: Record<string, string>; bad: string | null } {
  const on = new Set<string>();
  const values: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (plain.includes(a)) on.add(a);
    else if (Object.hasOwn(valued, a) && valued[a].test(argv[i + 1] ?? "")) values[a] = argv[++i];
    else return { on, values, bad: Object.hasOwn(valued, a) ? `${a} ${argv[i + 1] ?? ""}` : a };
  }
  return { on, values, bad: null };
}
