// A child of the found Node. The door never runs the core on the host's runtime, and the child is
// not told to be Electron's node: whatever it starts would inherit that.
import { spawn } from "node:child_process";
import { homedir } from "node:os";

const MAX_BYTES = 1024 * 1024;
const KILL_GRACE_MS = 2_000;

export interface Ran {
  /** null — ended by a signal, or never started. */
  code: number | null;
  stdout: string;
  stderr: string;
  /** Why it did not run to its own end. */
  error?: string;
}

export function childEnv(base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const { ELECTRON_RUN_AS_NODE: _, ...env } = base;
  return env;
}

export function run(
  bin: string,
  args: string[],
  o: { timeoutMs: number; signal?: AbortSignal; onLine?: (line: string) => void },
): Promise<Ran> {
  return new Promise((resolve) => {
    if (o.signal?.aborted) return resolve({ code: null, stdout: "", stderr: "", error: "stopped" });
    // The home, not the host's own directory: the core lays its roles by what lies around it.
    const child = spawn(bin, args, {
      cwd: homedir(),
      env: childEnv(),
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    const text = { stdout: "", stderr: "" };
    let error: string | undefined;
    let line = "";
    const kill = (why: string): void => {
      error ??= why;
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), KILL_GRACE_MS).unref();
    };
    const onAbort = (): void => kill("stopped");
    const timer = setTimeout(() => kill(`no answer in ${o.timeoutMs} ms`), o.timeoutMs);
    o.signal?.addEventListener("abort", onAbort, { once: true });
    for (const name of ["stdout", "stderr"] as const) {
      child[name].setEncoding("utf8");
      child[name].on("data", (chunk: string) => {
        if (text[name].length < MAX_BYTES) text[name] += chunk;
        if (name === "stderr" || !o.onLine) return;
        const lines = (line + chunk).split("\n");
        line = lines.pop() ?? "";
        lines.forEach(o.onLine);
      });
    }
    const end = (code: number | null, failed?: string): void => {
      clearTimeout(timer);
      o.signal?.removeEventListener("abort", onAbort);
      const why = error ?? failed;
      resolve({ code: error ? null : code, ...text, ...(why ? { error: why } : {}) });
    };
    child.on("error", (e) => end(null, e.message));
    child.on("close", (code) => {
      if (line) o.onLine?.(line);
      end(code, code === null ? "ended by a signal" : undefined);
    });
  });
}
