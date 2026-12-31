// One short isolated launch (graph @nks/nks-dev, node #15812): its own process group, a fresh empty
// directory as cwd and HOME, an environment of three names, text by stdin, capped output. Whatever
// ends it — its own exit, the deadline, too much output, a withdrawn consent, a cancelled call, the
// bridge's end — the whole group is killed, the directory removed, and nothing late is taken.
import { type ChildProcessByStdio, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Readable, type Writable } from "node:stream";

import { bindScope, scoped } from "../shared/scope.ts";
import { takeFileLock } from "../shared/seam-entrance.ts";
import { privateDirProblem, shortSocketDir } from "../shared/standings.ts";

const MAX_OUTPUT = 65_536;
/** How often a running launch asks whether it is still allowed. */
const WATCH_MS = 100;
/** A killed group that does not report its end is not waited for longer. */
const REAP_MS = 1_000;

export interface PlanLaunch {
  file: string;
  argv: string[];
  input: string;
  ms: number;
  signal: AbortSignal;
  /** Reads the consent anew: right before the spawn, while it runs, and before the result is taken. */
  allowed: () => boolean;
}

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

function launch(dir: string, run: PlanLaunch): Promise<string | null> {
  const env: Record<string, string> = { HOME: dir };
  for (const name of ["PATH", "LANG"]) {
    const value = process.env[name];
    if (value) env[name] = value;
  }
  return new Promise((resolve) => {
    if (!run.allowed()) return resolve(null);
    const child: ChildProcessByStdio<Writable, Readable, null> = spawn(run.file, run.argv, {
      cwd: dir,
      env,
      detached: true,
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
    });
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
    const finish = bindScope((text: string | null): void => {
      running.stop = null;
      clearTimeout(deadline);
      clearTimeout(reap);
      clearInterval(watch);
      run.signal.removeEventListener("abort", stop);
      process.removeListener("exit", onExit);
      resolve(text);
    });
    const stop = (): void => {
      if (!live) return;
      live = false;
      kill();
      child.stdout.destroy();
      reap = setTimeout(() => finish(null), REAP_MS);
    };
    const onExit = (): void => {
      kill();
      drop(dir);
    };
    const deadline = setTimeout(stop, run.ms);
    const watch = setInterval(() => run.allowed() || stop(), WATCH_MS);
    run.signal.addEventListener("abort", stop, { once: true });
    running.stop = stop;
    process.once("exit", onExit);
    if (run.signal.aborted) stop();
    child.on("error", () => finish(null)); // never started: no process, no group
    child.stdin.on("error", () => {}); // it may end without reading
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_OUTPUT) stop();
      else if (live) chunks.push(chunk);
    });
    // What the harness left behind in its group dies with it; `close` then follows.
    child.on("exit", kill);
    child.on("close", (code) => {
      const good = live && code === 0 && run.allowed();
      live = false;
      finish(good ? Buffer.concat(chunks).toString("utf8") : null);
    });
    child.stdin.end(run.input + "\n");
  });
}

/** The launch's whole output on a clean exit; null — it did not run or was cut. */
export async function runPlanner(run: PlanLaunch): Promise<string | null> {
  // No process group to kill there, so no launch.
  if (run.ms <= 0 || run.signal.aborted || process.platform === "win32") return null;
  // Shared across grants, HOME overrides and daemons. Never evict a live holder by age.
  const root = shortSocketDir();
  if (privateDirProblem(root)) return null;
  const slot = takeFileLock(join(root, "oracle-plan.lock"), Infinity);
  if (!slot.held) return null;
  let dir: string | null = null;
  try {
    dir = mkdtempSync(join(tmpdir(), "plan-"));
    return await launch(dir, { ...run, allowed: () => slot.owned() && run.allowed() });
  } catch {
    return null;
  } finally {
    if (dir) drop(dir);
    slot.release();
  }
}
