// Our bridge as a headless run's MCP server (graph @nks/nks-dev, node #12904): the daemon's own
// runtime and file, named to a harness that takes its MCP servers per run (Claude Code, Codex),
// and the whole environment the bridge needs to join this very daemon and its server — named
// explicitly, never left to what the harness passes on: Codex hands its MCP server only the env
// its config names (#12905), so a bridge that read its server from the daemon's own environment
// fell to the default production server with a stand's token (LAB, case of #12899). The auth dir
// (review round 2, finding 8), the server the daemon serves, its language and the call's pair.
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { envName, langOfServer, SPAWNED_FOR_ENV } from "../delivery/index.ts";
import { forcedLang } from "../shared/lang.ts";

/** The variable that names a bridge's auth dir — the daemon it joins. */
export const AUTH_DIR_ENV = envName("BRIDGE_AUTH_DIR");
/** The variable that names a bridge's server — the one the daemon serves. */
export const SERVER_ENV = envName("BRIDGE_URL");
const LANG_ENV = envName("BRIDGE_LANG");

/** The runtime and the bridge file as `ready` finds them; null — no such file. */
export function ownBridge(): { node: string; bridge: string } | null {
  const bridge = resolve(process.argv[1] ?? "");
  return existsSync(bridge) ? { node: process.execPath, bridge } : null;
}

let served: (() => string) | null = null;

/** The daemon's own server as it chose it (its `--auth-dir` session config), named once by the
 * daemon to the orchestrator; unnamed — unknown, and no headless run is launched on it. */
export const setServedServer = (read: () => string): void => {
  served = read;
};
export const servedServer = (): string => served?.()?.trim() ?? "";

export interface BridgeServe {
  authDir: string;
  /** The server the daemon serves: the bridge's only server. */
  server: string;
  /** The call's pair {invite, room} as JSON. */
  pair: string;
}

const NO_UPDATE_ENV = envName("BRIDGE_NO_UPDATE");

/** The bridge entry's whole environment: this daemon, its server and language, the pair, the
 * daemon's own update switch (the bridge is the daemon's file), and what the runtime needs —
 * every harness hands it through its own channel. */
export const bridgeEnv = ({ authDir, server, pair }: BridgeServe): Record<string, string> => {
  const noUpdate = process.env[NO_UPDATE_ENV];
  return {
    [AUTH_DIR_ENV]: authDir,
    [SERVER_ENV]: server,
    [LANG_ENV]: forcedLang() ?? langOfServer(server),
    [SPAWNED_FOR_ENV]: pair,
    ...(noUpdate ? { [NO_UPDATE_ENV]: noUpdate } : {}),
    ...(process.versions.bun ? { BUN_BE_BUN: "1" } : {}),
  };
};
