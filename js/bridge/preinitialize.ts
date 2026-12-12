// The MCP exit waits for this session's initialize, not its local answers (#13086).
import { envName } from "../delivery/index.ts";
import { scoped } from "../shared/scope.ts";
import { UpstreamError } from "./errors.ts";

type Waiter = { resolve: () => void; reject: (error: Error) => void };
const g = scoped(() => ({
  phase: "inactive" as "inactive" | "waiting" | "open" | "failed" | "expired" | "closed",
  arrived: false,
  waiters: [] as Waiter[],
  timer: null as ReturnType<typeof setTimeout> | null,
}));
const WAIT_MS = Number(process.env[envName("BRIDGE_PRE_INIT_WAIT_MS")]) || 10_000;
const LIMIT = 256;
const failure = (reason: string): UpstreamError =>
  new UpstreamError(reason, "http", null, UpstreamError.NOT_SENT);

export function beginPreinitialize(): void {
  g.phase = "waiting";
  g.arrived = false;
}

/** Once initialize arrives, its own transport deadline replaces the arrival deadline. */
export function initializeArrived(): void {
  g.arrived = true;
  if (g.timer) clearTimeout(g.timer);
  g.timer = null;
  if (g.phase === "expired") g.phase = "waiting";
}

export const preinitializeWaiting = (): boolean => g.phase === "waiting" || g.phase === "expired";

function finish(reason?: string): void {
  if (g.timer) clearTimeout(g.timer);
  g.timer = null;
  for (const waiter of g.waiters.splice(0)) {
    if (reason) waiter.reject(failure(reason));
    else waiter.resolve();
  }
}

export function settlePreinitialize(success: boolean): void {
  g.phase = success ? "open" : "failed";
  finish(success ? undefined : "initialize failed");
}

export function closePreinitialize(): void {
  if (g.phase === "open" || g.phase === "inactive" || g.phase === "failed") return;
  g.phase = "closed";
  finish("session closed before initialize");
}

/** Wait only at the MCP exit; local answers never enter this gate. */
export async function awaitPreinitialize(): Promise<void> {
  if (g.phase === "inactive" || g.phase === "open" || g.phase === "failed") return;
  if (g.phase === "expired") throw failure("initialize did not arrive");
  if (g.phase === "closed") throw failure("session closed before initialize");
  if (g.waiters.length >= LIMIT) throw failure("initialize queue full");
  await new Promise<void>((resolve, reject) => {
    g.waiters.push({ resolve, reject });
    if (!g.arrived)
      g.timer ??= setTimeout(() => {
        g.phase = "expired";
        finish("initialize did not arrive");
      }, WAIT_MS);
  });
}
