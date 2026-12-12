// Runtime selector for spawning the bridge child process across Node and Bun/OpenCode.
import { basename } from "node:path";

import { envName } from "../delivery/product.ts";

/**
 * What runs the bridge. Under pi/Claude — node itself. Under OpenCode the process is the Bun
 * built into the opencode binary: a bare execPath would start opencode with the bridge
 * path as a project directory (observed), whereas BUN_BE_BUN=1 runs it as plain bun.
 */
export function bridgeRuntime(): { bin: string; env: NodeJS.ProcessEnv } {
  const own = process.env[envName("NODE")]?.trim();
  if (own) return { bin: own, env: process.env };
  if (process.versions?.bun)
    return { bin: process.execPath, env: { ...process.env, BUN_BE_BUN: "1" } };
  if (!/^node/i.test(basename(process.execPath))) return { bin: "node", env: process.env };
  return { bin: process.execPath, env: process.env };
}
