// What the flat set asks of its place before the home's writer (homewriter.ts) touches it (#14570,
// @nks/nks-dev): the gate of earlier bridges is passed, and no part of the root is a link.
import { lstatSync, rmdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, sep } from "node:path";

import { asWriter as asHomeWriter } from "./homewriter.ts";

/** Bridges before this one ran a third-party installer behind this gate, for at most 40 s. */
const EARLIER_GATE = ".skill-catchup.lock";
const EARLIER_GATE_MS = 120_000;

export const asWriter = <T>(root: string, fn: () => T): Promise<T> =>
  asHomeWriter(() => {
    passEarlierGate(root);
    return fn();
  });

/** An earlier bridge's gate: a fresh one is a live installer, an old one was left for good. */
function passEarlierGate(root: string): void {
  const gate = join(dirname(root), EARLIER_GATE);
  const stat = lstatSync(gate, { throwIfNoEntry: false });
  if (!stat) return;
  if (Date.now() - stat.mtimeMs < EARLIER_GATE_MS) throw new Error(`writer_busy: ${gate}`);
  try {
    rmdirSync(gate);
  } catch {
    /* not that gate: it is nobody's lock now */
  }
}

/** Every standing component of root below the home is a real directory; a link is refused. */
export function realPlace(root: string): void {
  let at = homedir();
  for (const part of root.slice(at.length + 1).split(sep)) {
    at = join(at, part);
    const stat = lstatSync(at, { throwIfNoEntry: false });
    if (!stat) return;
    if (!stat.isDirectory()) throw new Error(`destination_not_a_directory: ${at}`);
  }
}
