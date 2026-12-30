// Whether a client's program stands on the machine (graph @nks/nks-dev, node #14823), by files
// alone: a command on PATH or in the person's own bin directories, or an application. A settings
// directory without the program is a trace of an earlier installation, not a client. The places of
// Windows applications are taken from their installers' habits and were not observed live.
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

import { envName } from "../delivery/index.ts";
import { which } from "./subagents.ts";

/** Probe seam: application roots instead of the system's own. */
const APPS_ENV = envName("DOCTOR_APPS");

export interface Program {
  commands: string[];
  /** Path under an application root on macOS. */
  mac?: string[];
  /** Path under %LOCALAPPDATA% on Windows. */
  win?: string[];
}

export const OPEN_CODE_PROGRAM: Program = { commands: ["opencode"], mac: ["OpenCode.app"] };

export const LINK_PROGRAMS = {
  antigravity: {
    commands: ["agy", "antigravity"],
    mac: ["Antigravity.app"],
    win: ["Programs/Antigravity/Antigravity.exe"],
  },
  cursor: {
    commands: ["cursor", "cursor-agent"],
    mac: ["Cursor.app"],
    win: ["Programs/cursor/Cursor.exe"],
  },
  windsurf: {
    commands: ["windsurf"],
    mac: ["Windsurf.app"],
    win: ["Programs/Windsurf/Windsurf.exe"],
  },
};

function appRoots(): string[] {
  const named = process.env[APPS_ENV];
  if (named !== undefined) return named.split(delimiter).filter(Boolean);
  return process.platform === "darwin" ? ["/Applications", join(homedir(), "Applications")] : [];
}

const localAppData = (): string =>
  process.platform === "win32" ? (process.env.LOCALAPPDATA ?? "") : "";

/** Claude Desktop from the Microsoft Store keeps its data in a package directory of its own. */
export function claudeStorePackage(): string | null {
  const packages = join(localAppData(), "Packages");
  if (!localAppData()) return null;
  try {
    const name = readdirSync(packages).find((n) => /^Claude_/.test(n));
    return name ? join(packages, name) : null;
  } catch {
    return null;
  }
}

export function programStands(p: Program): boolean {
  const bins = [".local/bin", ".bun/bin", ".opencode/bin"].map((d) => join(homedir(), d));
  const win = localAppData();
  return (
    p.commands.some(
      (c) => which(c, process.cwd()) !== null || bins.some((d) => existsSync(join(d, c))),
    ) ||
    (p.mac ?? []).some((app) => appRoots().some((root) => existsSync(join(root, app)))) ||
    (!!win && (p.win ?? []).some((path) => existsSync(join(win, path))))
  );
}
