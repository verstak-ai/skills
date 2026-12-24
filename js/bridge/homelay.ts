// The home bridge and the OpenCode plugin put in place (#14570, @nks/nks-dev): the judgement of what
// stands there, made again under the writer's lock. Bytes come here already checked against the
// published release (published.ts).
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { PLUGIN_COPY_FILE } from "../delivery/index.ts";
import { homeBridgePath } from "../shared/home.ts";
import { compareVersions } from "../shared/semver.ts";
import { versionIn } from "../shared/version.ts";
import { isKept, layFile, standing } from "./homewriter.ts";

export const opencodePluginPath = (): string =>
  join(homedir(), ".config", "opencode", "plugins", PLUGIN_COPY_FILE);
/** OpenCode is on this machine: its configuration directory stands. */
export const opencodeStands = (): boolean => existsSync(join(homedir(), ".config", "opencode"));

/**
 * What stands in the bridge's place against the bytes offered. `link` — pointed by hand at another
 * copy; `foreign` — a file that names no version of this delivery, or one left as the person's.
 */
export type HomeState = "empty" | "older" | "newer" | "same" | "other-bytes" | "link" | "foreign";

export function homeState(version: string, body: Buffer): HomeState {
  const now = standing(homeBridgePath());
  if (now === "other") return "link";
  if (!now?.length) return "empty";
  if (isKept(homeBridgePath())) return "foreign";
  const have = versionIn(now.toString("utf8"));
  if (!have) return "foreign";
  const cmp = compareVersions(version, have);
  if (cmp) return cmp > 0 ? "older" : "newer";
  return now.equals(body) ? "same" : "other-bytes";
}

/** Never a downgrade, never over a link or a foreign file. Returns what stood there. */
export function layHomeBridge(version: string, body: Buffer): HomeState {
  const state = homeState(version, body);
  if (!["newer", "link", "foreign"].includes(state)) layFile(homeBridgePath(), body);
  return state;
}
export const wasLaid = (s: HomeState): boolean => ["empty", "older", "other-bytes"].includes(s);

/**
 * The installed OpenCode plugin against the release's, apart from the bridge (#11531): the home
 * bridge may become the release by another way while the plugin stays an older build. One older
 * than the release is laid; the same or a newer one stays; one of no readable version is laid,
 * and that is said. `absent` — not installed, and only an installation puts it (`fresh`).
 */
export type PluginState = "absent" | "current" | "older" | "unread" | "link" | "kept";

export function pluginState(version: string): PluginState {
  const now = standing(opencodePluginPath());
  if (now === "other") return "link";
  if (!now) return "absent";
  if (isKept(opencodePluginPath())) return "kept";
  const have = versionIn(now.toString("utf8"));
  if (!have) return "unread";
  return compareVersions(have, version) >= 0 ? "current" : "older";
}

export function layPlugin(version: string, body: Buffer, fresh = false): PluginState {
  const state = pluginState(version);
  if (state === "older" || state === "unread" || (fresh && state === "absent"))
    layFile(opencodePluginPath(), body);
  else if (state === "current" && body.equals(standing(opencodePluginPath()) as Buffer))
    layFile(opencodePluginPath(), body); // stands already: only the record learns of it
  return state;
}
