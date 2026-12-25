// The bb CLI adapter of the orchestrator (graph @nks/nks-dev, nodes #13430, #13431, #10096).
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

import { binOf, runnable } from "./orchestra-bin.ts";
import { bears, NOT_HERE } from "./orchestra-birth.ts";
import { modelFlag } from "./orchestra-defaults.ts";
import { type CheckoutOf, remoteKey, run as runCmd } from "./orchestra-orca.ts";
import { sshRepository } from "./orchestra-remote.ts";
import { type Told, told } from "./orchestra-told.ts";
import { sameTreePath } from "./orchestra-tree-path.ts";

export type BbHarness = "opencode" | "agy" | "pi" | "claude" | "codex";
export type BbPermissionMode = "accept-edits" | "auto" | "full";
export type BbVisibility = "visible" | "hidden";

export interface BbSpec {
  harness: BbHarness;
  bin?: string;
  provider: string;
  /** What the description names; the launch is told what the machine permits (orchestra-modes.ts). */
  permission_mode?: BbPermissionMode;
  reasoning_level?: string;
  visibility?: BbVisibility;
  section?: string;
}

export const BB_PROVIDER: Record<BbHarness, string> = {
  opencode: "acp-opencode",
  agy: "acp-antigravity",
  pi: "pi",
  claude: "claude-code",
  codex: "codex",
};

const BB_MODES: Record<string, readonly BbPermissionMode[]> = {
  "acp-opencode": ["accept-edits", "full"],
  "acp-antigravity": ["accept-edits", "full"],
  pi: ["full"],
  "claude-code": ["accept-edits", "auto", "full"],
  codex: ["accept-edits", "auto", "full"],
};

const STRIP_ENV = new Set([
  "BB_THREAD_ID",
  "BB_THREAD_TOKEN",
  "BB_PROJECT_ID",
  "BB_ENVIRONMENT_ID",
]);
/** A thread the CLI no longer knows; a tell to it is not retried, the wake ends. */
export const BB_GONE_RE = /not found|thread_not_found/i;
/** The connection to the bb server was not made (graph @nks/nks-dev, node #14888): the word never
 * left, the thread is not refused — a wake that bb itself never saw. */
export const BB_UNREACHABLE_RE = /\b(ECONNREFUSED|ENOTFOUND|EHOSTUNREACH|ENETUNREACH)\b/;
/** The connection broke with no answer: like a timeout, it proves nothing about the word. */
export const BB_LOST_RE = /cannot connect to bb server|fetch failed/i;
export const BB_ARCHIVED_OR_GONE_RE = /not found|thread_not_found|already archived/i;
const str = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const hostFolded = (r: string): string => {
  const i = r.indexOf("/");
  return i < 0 ? r : r.slice(0, i).toLowerCase() + r.slice(i);
};

export const isBbHarness = (name: string): name is BbHarness => Object.hasOwn(BB_PROVIDER, name);

const ALLOWED_BB_KEYS = new Set([
  "models",
  "bin",
  "provider",
  "permission_mode",
  "reasoning_level",
  "visibility",
  "section",
]);

export function parseBb(
  name: BbHarness,
  x: Record<string, unknown>,
  topBin?: string,
): BbSpec | null {
  if (Object.keys(x).some((k) => !ALLOWED_BB_KEYS.has(k))) return null;
  const bin =
    x.bin === undefined ? topBin : str(x.bin) && isAbsolute(x.bin.trim()) ? x.bin.trim() : null;
  if (bin === null) return null;
  const provider =
    x.provider === undefined ? BB_PROVIDER[name] : str(x.provider) ? x.provider.trim() : "";
  if (!provider) return null;
  const allowed = BB_MODES[provider] ?? ["accept-edits", "auto", "full"];
  const mode = allowed.find((m) => m === x.permission_mode);
  if (x.permission_mode !== undefined && !mode) return null;
  const vis = x.visibility;
  if (vis !== undefined && vis !== "visible" && vis !== "hidden") return null;
  if (x.reasoning_level !== undefined && !str(x.reasoning_level)) return null;
  if (x.section !== undefined && !str(x.section)) return null;
  return {
    harness: name,
    ...(bin ? { bin } : {}),
    provider,
    ...(mode ? { permission_mode: mode } : {}),
    ...(str(x.reasoning_level) ? { reasoning_level: x.reasoning_level.trim() } : {}),
    ...(vis ? { visibility: vis } : {}),
    ...(str(x.section) ? { section: x.section.trim() } : {}),
  };
}

export function bbBin(named?: string): string | null {
  if (named) return binOf(named, "bb");
  const envCli = process.env.BB_CLI?.trim();
  if (envCli && isAbsolute(envCli) && runnable(envCli)) return envCli;
  const fromPath = binOf(null, "bb");
  if (fromPath) return fromPath;
  const rel = "Contents/Resources/app.asar.unpacked/node_modules/bb-app/host-daemon/dist/bb";
  for (const app of [
    join(homedir(), "Applications/bb.app", rel),
    join("/Applications/bb.app", rel),
  ])
    if (runnable(app)) return app;
  return null;
}

export const BB_RUN_TIMEOUT_MS = 20_000;

/** The CLI's environment: this process's own without the thread it runs for. */
export function bbEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([k, v]) => v !== undefined && !STRIP_ENV.has(k)),
  ) as NodeJS.ProcessEnv;
  // The session's own BB address, never its thread identity: a tell must read as an
  // external bridge wake, not as the thread talking to itself.
  for (const [k, v] of Object.entries(extra)) if (!STRIP_ENV.has(k) && v !== undefined) env[k] = v;
  return env;
}

/** The CLI asked or told; a thread is born in orchestra-birth.ts alone. */
export async function bbRun(
  bin: string,
  args: string[],
  input?: string,
  timeoutMs = BB_RUN_TIMEOUT_MS,
  extraEnv: Record<string, string> = {},
  signal?: AbortSignal,
): Promise<Told> {
  if (bears(args)) return NOT_HERE;
  const child = spawn(bin, args, {
    env: bbEnv(extraEnv),
    windowsHide: true,
    stdio: [input !== undefined ? "pipe" : "ignore", "pipe", "pipe"],
  });
  return told(child, timeoutMs, { input, signal });
}

export async function bbReady(
  spec?: Pick<BbSpec, "bin">,
  onVersion?: (v: string) => void,
): Promise<{ bin: string } | { code: string }> {
  const bin = bbBin(spec?.bin);
  if (!bin) return { code: "bb_missing" };
  const v = await bbRun(bin, ["--version"], undefined, 8_000);
  if (v.code !== 0) return { code: v.code === "ENOENT" ? "bb_missing" : "bb_unavailable" };
  onVersion?.(v.out.trim().replace(/\s+/g, " ").slice(0, 64));
  return { bin };
}

export interface BbProjects {
  checkouts: CheckoutOf;
  /** null — bb has no project for the checkout: it refuses its projectless proj_personal beside
   * `--environment <path>` with 400 (#13826), so there is nothing to launch under. */
  projectOf: (sourcePath: string, repository: string) => string | null;
}

/** Where this machine's bb keeps its own id. */
export const bbHostFile = (): string =>
  join(process.env.BB_DATA_DIR?.trim() || join(homedir(), ".bb"), "host-id");

/** This machine's id in bb: its own file, else the only machine bb lists; null — not known. */
async function bbHost(bin: string): Promise<string | null> {
  try {
    const id = readFileSync(bbHostFile(), "utf8").trim();
    if (id) return id;
  } catch {
    /* no such file: ask bb */
  }
  const res = await bbRun(bin, ["machine", "list", "--json"], undefined, 10_000);
  try {
    const list = res.code === 0 ? (JSON.parse(res.out) as { id?: unknown }[]) : [];
    const id = Array.isArray(list) && list.length === 1 ? list[0]?.id : undefined;
    return str(id) ? id : null;
  } catch {
    return null;
  }
}

export async function bbProjects(bin: string): Promise<BbProjects | string> {
  const res = await bbRun(bin, ["project", "list", "--json"], undefined, 10_000);
  if (res.code !== 0) return "bb_projects_unreadable";
  type Src = { hostId?: unknown; path?: unknown };
  type Proj = { id?: unknown; gitRemoteUrl?: unknown; sources?: Src[] };
  let list: Proj[];
  try {
    const parsed = JSON.parse(res.out) as unknown;
    list = Array.isArray(parsed) ? (parsed as Proj[]) : [];
  } catch {
    return "bb_projects_unreadable";
  }
  const sourcesOf = (p: Proj): Src[] => (Array.isArray(p.sources) ? p.sources : []);
  // bb 0.52.0 writes the machine's real id (#13826); a source without one, or "local", is ours.
  const unnamed = (s: Src): boolean => !s.hostId || s.hostId === "local";
  const here = list.some((p) => sourcesOf(p).some((s) => !unnamed(s))) ? await bbHost(bin) : "";
  if (here === null) return "bb_host_unknown";
  const rows = await Promise.all(
    list.map(async (p) => {
      const url = typeof p.gitRemoteUrl === "string" ? p.gitRemoteUrl.trim() : "";
      const remote = url ? await sshRepository(url, runCmd) : null;
      const key =
        typeof remote === "string" ? remote : remote === null && url ? remoteKey(url) : "";
      const paths = sourcesOf(p)
        .filter((s) => (unnamed(s) || s.hostId === here) && typeof s.path === "string" && s.path)
        .map((s) => String(s.path));
      return { id: typeof p.id === "string" ? p.id : "", key, paths };
    }),
  );
  return {
    checkouts: (repository) => {
      const want = hostFolded(repository);
      const paths = [
        ...new Set(rows.filter((r) => r.key && hostFolded(r.key) === want).flatMap((r) => r.paths)),
      ];
      if (!paths.length) return { code: "no_checkout" };
      if (paths.length > 1) return { code: "ambiguous_checkout" };
      return { path: paths[0] };
    },
    projectOf: (sourcePath, repository) => {
      const byPath = rows.find((r) => r.id && r.paths.some((p) => sameTreePath(p, sourcePath)));
      if (byPath) return byPath.id;
      const want = repository ? hostFolded(repository) : "";
      const byRepo = want
        ? rows.find((r) => r.id && r.paths.length && r.key && hostFolded(r.key) === want)
        : undefined;
      return byRepo?.id ?? null;
    },
  };
}

/** The mode is always named: without it bb takes the one its project remembers. */
export const bbSpawnArgv = (
  spec: BbSpec & Required<Pick<BbSpec, "permission_mode">>,
  project: string,
  worktree: string,
  model: string,
  title: string,
  parent?: string | null,
): string[] => [
  "thread",
  "spawn",
  "--project",
  project,
  "--environment",
  worktree,
  "--provider",
  spec.provider,
  ...modelFlag(model),
  "--permission-mode",
  spec.permission_mode,
  ...(spec.reasoning_level ? ["--reasoning-level", spec.reasoning_level] : []),
  ...(spec.section ? ["--section", spec.section] : []),
  ...(spec.visibility ? ["--visibility", spec.visibility] : []),
  "--title",
  title,
  // A place in bb's list alone: the parent's thread is never woken by its child's turns (#14523).
  ...(parent ? ["--parent-thread", parent, "--parent-notifications", "off"] : []),
  "--prompt-file",
  "-",
  "--json",
];
