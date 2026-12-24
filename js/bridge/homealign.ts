// Home against the file that runs (graph @nks/nks-dev, nodes #4509, #6650, #14570). A newer home
// copy is run instead of it — at once, before anything else. A newer own copy goes home, but only
// the bytes of a published release do: the mark in a file says "built as a release", not
// "released", and a candidate run with the real home once became the machine's daemon. The
// question to the release source is asked in the background, and only while home is behind.
import { lstatSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { BRIDGE_FILE, PLUGIN_FILE } from "../delivery/index.ts";
import { homeBridgePath } from "../shared/home.ts";
import { compareVersions } from "../shared/semver.ts";
import { devBuildIn, releaseBuild, VERSION, versionIn } from "../shared/version.ts";
import { errorMessage } from "./errors.ts";
import { layHomeBridge, layPlugin, opencodePluginPath, pluginState, wasLaid } from "./homelay.ts";
import { asWriter, standing } from "./homewriter.ts";
import { assertPublished } from "./published.ts";
import { log } from "./streams.ts";

export const selfPath = (): string => fileURLToPath(import.meta.url);

export const isSymlink = (path: string): boolean =>
  !!lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink();

const bytesOf = (path: string): Buffer | null => {
  try {
    return readFileSync(path);
  } catch {
    return null;
  }
};
export const versionOf = (path: string): string | null =>
  versionIn(bytesOf(path)?.toString("utf8") ?? "");

/** Own bytes, when this file and home are two copies of the delivery to be compared. */
function own(self: string): Buffer | null {
  const home = homeBridgePath();
  if (self === home || isSymlink(home)) return null; // a home pointed by hand is not ours
  const mine = bytesOf(self);
  return mine && versionIn(mine.toString("utf8")) ? mine : null;
}

/** The home copy, when it is newer than this file: run it instead. */
export function newerHome(self = selfPath()): string | null {
  const home = homeBridgePath();
  const have = own(self) && versionOf(home);
  return have && compareVersions(VERSION, have) < 0 ? home : null;
}

/**
 * Put this very build home when home is behind it: absent, older, or an explicit dev build of the
 * same version. At an equal version anything else stays: builds of one version have no order.
 * Returns what was laid. Bytes that are not the published release's throw NotPublished.
 */
export async function alignHome(self = selfPath()): Promise<string[]> {
  const mine = own(self);
  if (!mine || !releaseBuild()) return [];
  const home = homeBridgePath();
  const now = standing(home);
  if (now === "other") return [];
  const text = now?.toString("utf8") ?? "";
  const have = versionIn(text);
  const cmp = have ? compareVersions(VERSION, have) : now?.length ? 0 : 1;
  if (cmp < 0 || (cmp === 0 && !devBuildIn(text))) return [];
  await assertPublished(VERSION, BRIDGE_FILE, mine);
  const beside = bytesOf(join(dirname(self), PLUGIN_FILE));
  const plugin = beside && ["older", "unread"].includes(pluginState(VERSION)) ? beside : null;
  if (plugin) await assertPublished(VERSION, PLUGIN_FILE, plugin);
  return asWriter(() => {
    const laid = wasLaid(layHomeBridge(VERSION, mine)) ? [home] : [];
    if (plugin && ["older", "unread"].includes(layPlugin(VERSION, plugin)))
      laid.push(opencodePluginPath());
    return laid;
  });
}

/** The same beside a start, which does not wait for it: each file laid is told. */
export function alignBeside(laid: (path: string) => void): void {
  alignHome().then(
    (paths) => paths.forEach(laid),
    (e) => log(`home is not aligned with this build: ${errorMessage(e)}`),
  );
}
