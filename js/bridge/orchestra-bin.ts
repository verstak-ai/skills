// The binary of a harness the bridge raises itself (graph @nks/nks-dev, nodes #10777, #12904):
// the description's absolute `bin`, else the name on the daemon's PATH.
import { accessSync, constants, statSync } from "node:fs";
import { delimiter, join } from "node:path";

export const runnable = (p: string): boolean => {
  try {
    accessSync(p, constants.X_OK);
    return statSync(p).isFile();
  } catch {
    return false;
  }
};

/** The named binary when it runs, else the first `name` on PATH that does; null — none. */
export const binOf = (named: string | null, name: string): string | null =>
  named
    ? runnable(named)
      ? named
      : null
    : ((process.env.PATH ?? "")
        .split(delimiter)
        .filter(Boolean)
        .map((d) => join(d, name))
        .find(runnable) ?? null);
