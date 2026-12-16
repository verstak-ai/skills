// Which stand call the bridge runs as busy-only (graph @nks/nks-dev, node #6509):
// one truth for the bridge (bridge/status.ts, bridge/launchstand.ts) and the OpenCode plugin
// (opencode/satellite.ts, opencode/spawned-for.ts). Any other set argument means taking the seat.

import { isEmptySpawnPlaceholder } from "./spawned-for.ts";

/** Arguments of a busy-only call; satellite_of and cwd are filled in by the OpenCode plugin. */
export const STATUS_ONLY_ARGS: ReadonlySet<string> = new Set([
  "realm",
  "karta",
  "name",
  "cwd",
  "status",
  "satellite_of",
]);

export const unset = (v: unknown): boolean =>
  v == null || v === false || v === "" || isEmptySpawnPlaceholder(v);

/** Strict-schema tool callers emit `status: ""` alongside booleans/model on an ordinary seating call (#13197). */
export const isStrictEmptyStatusSeating = (a: Record<string, unknown>): boolean =>
  a.status === "" &&
  !unset(a.karta) &&
  (Object.hasOwn(a, "repeat_knock") || Object.hasOwn(a, "mute_siblings") || !unset(a.model));

/** Set arguments outside the busy-only list — they take the full seat-taking path. */
export const takingArgs = (args: Record<string, unknown>): string[] =>
  Object.keys(args).filter((k) => !STATUS_ONLY_ARGS.has(k) && !unset(args[k]));
