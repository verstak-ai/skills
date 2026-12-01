import { readFileSync } from "node:fs";
import { join } from "node:path";

import { DEFAULT_SERVER_URL, envName } from "../delivery/index.ts";
import { envOf } from "./scope.ts";

export const serverChoicePath = (authDir: string): string => join(authDir, "server");

export function readServerChoice(authDir: string): string | null {
  try {
    const text = readFileSync(serverChoicePath(authDir), "utf8").trim();
    return text ? new URL(text).href : null;
  } catch {
    return null;
  }
}

/** The bridge's precedence when no address is supplied on its command line. */
export function selectedServer(authDir: string): {
  url: string;
  source: "env" | "file" | "default";
} {
  const env = envOf(envName("BRIDGE_URL"))?.trim();
  const file = env ? null : readServerChoice(authDir);
  return {
    url: env || file || DEFAULT_SERVER_URL,
    source: env ? "env" : file ? "file" : "default",
  };
}
