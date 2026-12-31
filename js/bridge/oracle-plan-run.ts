// One short isolated launch (graph @nks/nks-dev, node #15812): a machine-wide slot, one deadline over
// everything done in it, and commands that each run in their own process group with a fresh empty
// directory as cwd and HOME, a bare environment, text by stdin and capped output. Whatever ends it —
// its own exit, the deadline, too much output, a withdrawn consent, a cancelled call, the bridge's
// end — the whole group is killed, the directory removed, and nothing late is taken.
import { type ChildProcessByStdio, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Readable, type Writable } from "node:stream";

import { envOf, scoped } from "../shared/scope.ts";
import { takeFileLock } from "../shared/seam-entrance.ts";
import { privateDirProblem, shortSocketDir } from "../shared/standings.ts";

export const MAX_OUTPUT = 65_536;
/** How often a running launch asks whether it is still allowed. */
const WATCH_MS = 100;
/** A killed group that does not report its end is not waited for longer. */
const REAP_MS = 1_000;
/** The way to the network is the machine's, not a secret of the bridge's. */
const PROXIES = ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY"];
const PASSED = [...PROXIES, ...PROXIES.map((k) => k.toLowerCase())];

export interface PlanCommand {
  file: string;
  argv: string[];
  input?: string;
  /** Names of the harness's own home, added to the bare environment. */
  env?: Record<string, string>;
  /** Take stderr with the output. */
  stderr?: boolean;
}

/** What an adapter works with inside the slot. */
export interface PlanShell {
  /** Fires at the end of the launch, whatever ended it. */
  signal: AbortSignal;
  /** The command's whole output on a clean exit; null — it did not run, failed or was cut. */
  exec: (command: PlanCommand) => Promise<string | null>;
  /** The same shell for a step that may take only so long. */
  within: (ms: number) => PlanShell;
  /** A file of the launch, gone with it; its path. */
  file: (name: string, text: string) => string;
}

export interface PlanBounds {
  ms: number;
  signal: AbortSignal;
  /** Reads the consent anew: at the start, while it runs, and before the result is taken. */
  allowed: () => boolean;
}

export const BUSY = Symbol("the machine's slot is taken");

const running = scoped(() => ({ stop: null as (() => void) | null }));
/** The session ends: its launch is cut at once, so the leave does not wait out the deadline. */
export const stopPlanner = (): void => running.stop?.();

const drop = (dir: string): void => {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  } catch {
    /* the system's temporary directory is swept by the system */
  }
};

function bareEnv(home: string, extra: Record<string, string>): Record<string, string> {
  const env: Record<string, string> = { HOME: home };
  for (const name of ["PATH", "LANG"]) {
    const value = process.env[name];
    if (value) env[name] = value;
  }
  for (const name of PASSED) {
    const value = envOf(name);
    if (value) env[name] = value;
  }
  return { ...env, ...extra };
}

function execute(root: string, command: PlanCommand, signal: AbortSignal): Promise<string | null> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(null);
    const dir = mkdtempSync(join(root, "run-"));
    const child = spawn(command.file, command.argv, {
      cwd: dir,
      env: bareEnv(dir, command.env ?? {}),
      detached: true,
      windowsHide: true,
      stdio: ["pipe", "pipe", command.stderr ? "pipe" : "ignore"],
    }) as ChildProcessByStdio<Writable, Readable, Readable | null>;
    const chunks: Buffer[] = [];
    let size = 0;
    let live = true;
    let reap: NodeJS.Timeout | undefined;
    const kill = (): void => {
      try {
        if (child.pid) process.kill(-child.pid, "SIGKILL");
      } catch {
        /* the group is gone already */
      }
    };
    const finish = (text: string | null): void => {
      clearTimeout(reap);
      signal.removeEventListener("abort", stop);
      process.removeListener("exit", kill);
      resolve(text);
    };
    const stop = (): void => {
      if (!live) return;
      live = false;
      kill();
      child.stdout.destroy();
      child.stderr?.destroy();
      reap = setTimeout(() => finish(null), REAP_MS);
    };
    const take = (chunk: Buffer): void => {
      size += chunk.length;
      if (size > MAX_OUTPUT) stop();
      else if (live) chunks.push(chunk);
    };
    signal.addEventListener("abort", stop, { once: true });
    process.once("exit", kill);
    child.on("error", () => finish(null)); // never started: no process, no group
    child.stdin.on("error", () => {}); // it may end without reading
    child.stdout.on("data", take);
    child.stderr?.on("data", take);
    // What the harness left behind in its group dies with it; `close` then follows.
    child.on("exit", kill);
    child.on("close", (code) => {
      const good = live && code === 0;
      live = false;
      finish(good ? Buffer.concat(chunks).toString("utf8") : null);
    });
    child.stdin.end(command.input === undefined ? "" : `${command.input}\n`);
  });
}

const shellOf = (root: string, signal: AbortSignal): PlanShell => ({
  signal,
  exec: (command) => execute(root, command, signal),
  within: (ms) => shellOf(root, AbortSignal.any([signal, AbortSignal.timeout(ms)])),
  file: (name, text) => {
    const path = join(root, name);
    writeFileSync(path, text, { mode: 0o600 });
    return path;
  },
});

async function bounded<T>(
  root: string,
  bounds: PlanBounds,
  work: (shell: PlanShell) => Promise<T | null>,
): Promise<T | null> {
  const cut = new AbortController();
  const stop = (): void => cut.abort();
  const onExit = (): void => drop(root);
  const deadline = setTimeout(stop, bounds.ms);
  const watch = setInterval(() => bounds.allowed() || stop(), WATCH_MS);
  bounds.signal.addEventListener("abort", stop, { once: true });
  running.stop = stop;
  process.once("exit", onExit);
  try {
    if (bounds.signal.aborted || !bounds.allowed()) return null;
    const got = await work(shellOf(root, cut.signal));
    return cut.signal.aborted || !bounds.allowed() ? null : got;
  } finally {
    running.stop = null;
    clearTimeout(deadline);
    clearInterval(watch);
    bounds.signal.removeEventListener("abort", stop);
    process.removeListener("exit", onExit);
    stop();
  }
}

/** The work's result inside the machine's slot; null — it was cut or gave none. */
export async function inPlanSlot<T>(
  bounds: PlanBounds,
  work: (shell: PlanShell) => Promise<T | null>,
): Promise<T | null | typeof BUSY> {
  // No process group to kill there, so no launch.
  if (bounds.ms <= 0 || bounds.signal.aborted || process.platform === "win32") return null;
  // Shared across grants, HOME overrides and daemons. Never evict a live holder by age.
  const locks = shortSocketDir();
  if (privateDirProblem(locks)) return null;
  const slot = takeFileLock(join(locks, "oracle-plan.lock"), Infinity);
  if (!slot.held) return BUSY;
  let root: string | null = null;
  try {
    root = mkdtempSync(join(tmpdir(), "plan-"));
    return await bounded(
      root,
      { ...bounds, allowed: () => slot.owned() && bounds.allowed() },
      work,
    );
  } catch {
    return null;
  } finally {
    if (root) drop(root);
    slot.release();
  }
}
