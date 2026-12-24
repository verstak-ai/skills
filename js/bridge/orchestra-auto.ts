// The person's permission for the raised agents of this machine to work without confirmations
// (graph @nks/nks-dev, nodes #14849, #14853). It lies beside the orchestrator's flag in a file of
// its own: `on`, `off` and an earlier build write the flag whole and would lose it. Given by
// `orchestra auto on` typed at a terminal, by the installation's --auto, or by the AUTO variable in
// the daemon's own environment; what the server holds — a launcher's card, a call — never gives it.
// No file — nobody has decided yet: a machine whose person switched the orchestrator on before this
// permission existed inherits it once, if its descriptions already raised agents so.
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { envName } from "../delivery/index.ts";
import { seamRunDir } from "../shared/seam-entrance.ts";
import { envAdmitted, readOrchestraFlag } from "./orchestra-flag.ts";
import { commitStaged, locked, stagedPath } from "./orchestra-runs-lock.ts";

export const AUTO_ENV = envName("ORCHESTRA_AUTO");
/** The permission of the daemon's own environment. */
export const envAuto = (): boolean =>
  ["1", "true", "yes"].includes(process.env[AUTO_ENV]?.trim().toLowerCase() ?? "");

export type AutoBy = "terminal" | "variable" | "inherited" | "command";
/** on: null — decided by nobody; `pending` — what the descriptions said before `at` may still be
 * inherited (orchestra-auto-inherit.ts), without it nothing is any more. */
export interface AutoWord {
  on: boolean | null;
  by?: AutoBy;
  pending?: true;
  at: string;
}

/** Where the word lies. */
export const autoPlace = (authDir: string): string => join(authDir, "run", "orchestra-auto.json");
const autoFile = (authDir: string): string => join(seamRunDir(authDir), "orchestra-auto.json");
const autoLies = (authDir: string): boolean => existsSync(autoFile(authDir));

/** The word as it lies; null — none, or not readable: the careful mode either way. */
export function readAuto(authDir: string): AutoWord | null {
  try {
    const { on, by, pending, at } = JSON.parse(readFileSync(autoFile(authDir), "utf8")) as AutoWord;
    if ((typeof on !== "boolean" && on !== null) || typeof at !== "string") return null;
    return { on, ...(by ? { by } : {}), ...(on === null && pending ? { pending } : {}), at };
  } catch {
    return null;
  }
}

/** Written whole under its lock; `still` — looked at under it: false leaves all as it lies. */
export function writeAuto(
  authDir: string,
  word: Omit<AutoWord, "at">,
  still: () => boolean = () => true,
): void {
  const file = autoFile(authDir);
  locked(
    file,
    (owned) => {
      if (!still()) return;
      const staged = stagedPath(file, randomUUID());
      try {
        writeFileSync(staged, JSON.stringify({ ...word, at: new Date().toISOString() }) + "\n", {
          mode: 0o600,
        });
        commitStaged(staged, file, owned);
      } finally {
        rmSync(staged, { force: true });
      }
    },
    true,
  );
}

/** Whose word lets the agents work without confirmations now; null — the careful mode. */
export function autoBy(authDir: string): AutoBy | null {
  const word = readAuto(authDir);
  if (word?.on === false) return null;
  return word?.on ? (word.by ?? "terminal") : envAuto() ? "variable" : null;
}
export const autoPermitted = (authDir: string): boolean => autoBy(authDir) !== null;

/** The person's own word switched the orchestrator on, not the default. */
export const switchedOnByPerson = (authDir: string): boolean => {
  const flag = readOrchestraFlag(authDir);
  return !!flag?.on && (envAdmitted() || flag.consent?.by === "terminal");
};

/** A rising daemon, once per machine: nothing to inherit — settled; else the moment is marked, and
 * only what lay in mind before it may be inherited. */
export const settleAuto = (authDir: string): void =>
  void (
    autoLies(authDir) ||
    writeAuto(
      authDir,
      switchedOnByPerson(authDir) ? { on: null, pending: true } : { on: null },
      () => !autoLies(authDir),
    )
  );
