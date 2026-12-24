// Where the bridge lies, and what is told of its home copy.
import { accessSync, constants, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { BRIDGE_FILE, BRIDGE_SKILL, envName, PI } from "../delivery/index.ts";
import { homeBridgePath } from "../shared/home.ts";
import { words } from "../shared/lang.ts";
import { versionIn } from "../shared/version.ts";

export { homeBridgePath };

const BRIDGE_PATH_ENV = envName("BRIDGE_PATH");

export type Notify = (text: string, level?: "info" | "warning" | "error") => void;

/** Strict X.Y.Z comparison: 1 if a is newer than b, -1 if older, 0 if equal or unreadable. */
export function newer(a: string, b: string): number {
  const pa = a.split(".").map(Number),
    pb = b.split(".").map(Number);
  if (pa.length !== 3 || pb.length !== 3 || [...pa, ...pb].some((n) => !Number.isInteger(n)))
    return 0;
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  return 0;
}

/**
 * The bridge that came in this same package. Derived ONCE and serving both halves — the one
 * mirroring the home copy and the one raising the bridge — so they never mirror one file and run
 * another. Throws when the loader gave no own path — call under try.
 */
export function packagedBridgePath(): string {
  return resolve(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "skills",
    BRIDGE_SKILL,
    "scripts",
    BRIDGE_FILE,
  );
}

/**
 * What the person should know of the home copy before the bridge is raised. The copy itself is not
 * written here (#14570): the packaged bridge this extension raises puts its own build home by the
 * delivery's one writer (bridge/homealign.ts) — only the bytes of a published release, never a
 * downgrade, never over a link. Spoken: a packaged bridge of no readable version, and a home copy
 * newer than the packaged one. A path named by the variable is the person's choice.
 */
export function tellHomeBridge(notify: Notify): void {
  if (process.env[BRIDGE_PATH_ENV]?.trim()) return;
  const read = (path: () => string): string | null => {
    try {
      return readFileSync(path(), "utf8");
    } catch {
      return null; // no such copy, or the loader gave no own path
    }
  };
  const packaged = read(packagedBridgePath);
  if (packaged === null) return; // the delivery carries no bridge — that is the bridge skill's business
  const mine = versionIn(packaged);
  if (!mine) return notify(words(PI).versionUnreadable(), "warning");
  const home = versionIn(read(homeBridgePath) ?? "");
  if (home && newer(home, mine) > 0) notify(words(PI).homeNewer(home, mine), "warning");
}

/**
 * The bridge's path is derived, not hard-coded. ORDER MATTERS: the delivery's bridge first, the
 * home copy only when the delivery carries none — the extension and the bridge share one
 * notification protocol and one version, while the home copy may lag.
 */
export function findBridge(): { path: string; tried: string[] } | { path: null; tried: string[] } {
  const tried: string[] = [];
  const push = (p: string | null | undefined) => {
    if (!p) return;
    tried.push(p);
  };
  const named = process.env[BRIDGE_PATH_ENV]?.trim();
  push(named ? resolve(named) : null);
  try {
    // A git install of pi puts the extension next to the skills of the same repository.
    push(packagedBridgePath());
  } catch {
    /* the loader gave no own path — the variable and the home copy remain */
  }
  push(homeBridgePath());
  for (const candidate of tried) {
    try {
      accessSync(candidate, constants.R_OK);
      return { path: candidate, tried };
    } catch {
      /* next candidate */
    }
  }
  return { path: null, tried };
}
