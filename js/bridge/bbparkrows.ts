// The BB threads whose seats the daemon holds while bb keeps them unloaded, on disk (graph
// @nks/nks-dev, node #14829; bbpark.ts): a later daemon takes them over by these rows.
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { seamRunDir } from "../shared/seam-path.ts";
import { CFG } from "./config.ts";
import { writeOwned } from "./doorfiles.ts";
import type { Park } from "./dshpark.ts";
import { log } from "./streams.ts";

/** A parked thread on disk (0600: the url carries the seat's token, as its hold record does). */
export interface ThreadRow {
  key: string;
  url: string;
  standing: string;
  beside: string[];
  seat: Park["seat"];
  thread: string;
  cwd: string;
  env: Record<string, string>;
  /** The MCP server of the session that parked the seat: a later daemon takes it under this one, not under its own. */
  server: string;
}

const rowsPath = (): string => join(seamRunDir(CFG.authDir), "bb-parks.json");

export function readRows(): ThreadRow[] {
  try {
    const rows = JSON.parse(readFileSync(rowsPath(), "utf8")) as unknown;
    return Array.isArray(rows) ? (rows as ThreadRow[]).filter((r) => !!r?.key && !!r.url) : [];
  } catch {
    return [];
  }
}

export function writeRows(rows: ThreadRow[]): void {
  try {
    mkdirSync(dirname(rowsPath()), { recursive: true, mode: 0o700 });
    writeOwned(rowsPath(), JSON.stringify(rows) + "\n");
  } catch (e) {
    log(`parked bb threads not written: ${(e as Error).message}`);
  }
}

/** The seat's own session is back, or its park is over: a later daemon does not take it. */
export function forgetThread(key: string): void {
  const rows = readRows();
  if (rows.some((r) => r.key === key)) writeRows(rows.filter((r) => r.key !== key));
}
