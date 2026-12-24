// What stands on this machine: a Node the core runs on, and the core itself. Looking writes nothing.
import { accessSync, constants, existsSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import { run } from "./child.ts";
import { envName, NODE_MIN } from "./product.ts";

export type NodeLook =
  | { state: "ready"; bin: string; version: string }
  | { state: "old"; bin: string; version: string }
  | { state: "absent" };
export type CoreLook =
  | { state: "absent" }
  | { state: "ready"; version: string }
  | { state: "broken"; why: string }
  /** The file is there, and there is no Node to try it with. */
  | { state: "unchecked" };

const LOOK_MS = 20_000;
const EXE = process.platform === "win32" ? "node.exe" : "node";

/** Where Node lies when the host was started without the person's shell. */
function knownPlaces(): string[] {
  const home = homedir();
  if (process.platform === "win32") {
    const { ProgramFiles, LOCALAPPDATA, APPDATA, NVM_SYMLINK } = process.env;
    const at = (base: string | undefined, ...rest: string[]): string[] =>
      base ? [join(base, ...rest, EXE)] : [];
    return [
      ...at(ProgramFiles, "nodejs"),
      ...at(NVM_SYMLINK),
      ...at(LOCALAPPDATA, "Volta", "bin"),
      ...at(APPDATA, "fnm", "aliases", "default"),
    ];
  }
  const nvm = join(home, ".nvm", "versions", "node");
  const versions = existsSync(nvm) ? readdirSync(nvm) : [];
  versions.sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
  return [
    "/opt/homebrew/bin/node",
    "/usr/local/bin/node",
    "/usr/bin/node",
    "/snap/bin/node",
    join(home, ".volta", "bin", "node"),
    join(home, ".local", "share", "mise", "shims", "node"),
    join(home, ".local", "share", "fnm", "aliases", "default", "bin", "node"),
    ...versions.map((v) => join(nvm, v, "bin", "node")),
  ];
}

function runnable(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** The first Node new enough: named by the variable, on PATH, in the known places. */
export async function findNode(
  env: NodeJS.ProcessEnv = process.env,
  known: string[] = knownPlaces(),
): Promise<NodeLook> {
  const path = env.PATH ?? env.Path ?? "";
  const own = env[envName("NODE")]?.trim();
  const dirs = path.split(delimiter).filter((d) => isAbsolute(d));
  const places = [...(own ? [own] : []), ...dirs.map((d) => join(d, EXE)), ...known];
  let old: NodeLook = { state: "absent" };
  for (const bin of new Set(places)) {
    if (!runnable(bin)) continue;
    const { stdout } = await run(bin, ["--version"], { timeoutMs: LOOK_MS });
    const version = /^v(\d+\.\S+)/u.exec(stdout.trim())?.[1];
    if (!version) continue; // a version manager's shim with no version set
    if (Number.parseInt(version, 10) >= NODE_MIN) return { state: "ready", bin, version };
    if (old.state === "absent") old = { state: "old", bin, version };
  }
  return old;
}

export async function look(
  corePath: string,
  known?: NodeLook,
): Promise<{ node: NodeLook; core: CoreLook }> {
  const node = known ?? (await findNode());
  if (!existsSync(corePath)) return { node, core: { state: "absent" } };
  if (node.state !== "ready") return { node, core: { state: "unchecked" } };
  const r = await run(node.bin, [corePath, "--version"], { timeoutMs: LOOK_MS });
  const version = r.code === 0 ? /\d+\.\d+\.\d+\S*/u.exec(r.stdout)?.[0] : undefined;
  if (version) return { node, core: { state: "ready", version } };
  const why = r.error ?? (r.stderr.trim().split("\n").at(-1) || `exit code ${r.code}`);
  return { node, core: { state: "broken", why: why.slice(0, 500) } };
}
