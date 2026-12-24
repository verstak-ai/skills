// What a started client said and how it ended, read to its close; starts nothing itself.
import type { ChildProcess } from "node:child_process";

export interface Told {
  code: number | string;
  out: string;
  err: string;
}

export function told(
  child: ChildProcess,
  timeoutMs: number,
  { input, signal }: { input?: string; signal?: AbortSignal } = {},
): Promise<Told> {
  return new Promise((resolve) => {
    const abort = (): void => void child.kill("SIGKILL");
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
    let out = "";
    let err = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
      // A child of it may hold the pipes: without this the close would never come.
      child.stdout?.destroy();
      child.stderr?.destroy();
    }, timeoutMs);
    timer.unref();
    child.stdout?.setEncoding("utf8").on("data", (c) => (out += String(c)));
    child.stderr?.setEncoding("utf8").on("data", (c) => (err += String(c)));
    const end = (code: number | string, text: string): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      resolve({ code, out, err: text });
    };
    child.once("error", (e: NodeJS.ErrnoException) => end(e.code ?? 1, err || e.message));
    child.once("close", (code) => end(timedOut ? "timeout" : (code ?? 1), err));
    if (input !== undefined && child.stdin) {
      child.stdin.on("error", () => {});
      child.stdin.end(input);
    }
  });
}
