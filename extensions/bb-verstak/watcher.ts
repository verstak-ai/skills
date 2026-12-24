import { spawn, type ChildProcess } from "node:child_process";
import { bridgeJoin, PARTS_ENV } from "./parts.ts";
import { DeliveryPump } from "./pump.ts";

export interface WatchBinding {
  standingKey: string;
  threadId: string;
  realm: string;
  karta: string;
  name: string;
}

export type WatcherStatus = "starting" | "listening" | "delivering" | "reconnecting" | "stopped";

export interface WatcherRuntimeState {
  standingKey: string;
  threadId: string;
  status: WatcherStatus;
  pid: number | null;
  lastError: string | null;
  lastExitCode: number | null;
  updatedAtMs: number;
}

export interface WatcherConfig {
  nodeBin: string;
  bridgePath: string;
  backoffMs?: readonly number[];
  /** Retry schedule of a send BB refused, capped at its last step (pump.ts). */
  retryMs?: readonly number[];
  /** How often a busy thread with kept frames is looked at again (pump.ts). */
  holdMs?: number;
  respawnDelayMs?: number;
  maxOutputBytes?: number;
  killGraceMs?: number;
}

/**
 * Frames a watchdog has already printed — and so marked delivered at the door, which will not
 * replay them — kept until BB accepts them: a failed send, a BB restart or an unload mid-delivery
 * duplicates a frame, never loses it.
 */
export interface WakeOutbox {
  hold(binding: WatchBinding, payload: string): number;
  release(id: number): void;
  /** The frames kept for this seat and this thread: a rebound seat's old ones are not the new thread's. */
  pending(binding: WatchBinding): Array<{ id: number; payload: string }>;
}

export function memoryOutbox(): WakeOutbox {
  const held = new Map<number, { key: string; threadId: string; payload: string }>();
  let next = 1;
  return {
    hold: (b, payload) => {
      held.set(next, { key: b.standingKey, threadId: b.threadId, payload });
      return next++;
    },
    release: (id) => void held.delete(id),
    pending: (b) =>
      [...held]
        .filter(([, h]) => h.key === b.standingKey && h.threadId === b.threadId)
        .map(([id, h]) => ({ id, payload: h.payload })),
  };
}

/** The bridge runs as node: under BB's Electron runtime execPath is node only with this set. */
export function childEnv(base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return { ...base, ELECTRON_RUN_AS_NODE: "1" };
}

export interface WatcherCallbacks {
  /** Resolves when BB accepted the frame (or the thread is gone); throws to have it retried. */
  onWake: (binding: WatchBinding, text: string, caption: string | null) => Promise<void>;
  /** Whether the thread takes a wake now; false holds its frames (pump.ts). */
  ready?: (binding: WatchBinding) => Promise<boolean>;
  outbox?: WakeOutbox;
  onStateChange?: (state: WatcherRuntimeState) => void;
  log?: {
    info: (msg: string) => void;
    warn: (msg: string) => void;
    error: (msg: string) => void;
  };
}

const DEFAULT_BACKOFF_MS = [2_000, 5_000, 15_000, 30_000] as const;
const DEFAULT_RESPAWN_DELAY_MS = 250;
/** Above the longest line the bridge gives as parts (a million signs, js/shared/wakeparts.ts). */
const DEFAULT_MAX_OUTPUT_BYTES = 8 * 1024 * 1024;
const DEFAULT_KILL_GRACE_MS = 2_000;

interface ManagedWatcher {
  binding: WatchBinding;
  configKey: string;
  abort: AbortController;
  child: ChildProcess | null;
  state: WatcherRuntimeState;
  loopPromise: Promise<void>;
  pump: DeliveryPump | null;
}

export class WatcherManager {
  private readonly watchers = new Map<string, ManagedWatcher>();
  private config: WatcherConfig;
  private readonly callbacks: WatcherCallbacks;
  private readonly outbox: WakeOutbox;
  private disposed = false;

  constructor(config: WatcherConfig, callbacks: WatcherCallbacks) {
    this.config = { ...config };
    this.callbacks = callbacks;
    this.outbox = callbacks.outbox ?? memoryOutbox();
  }

  updateConfig(config: WatcherConfig, bindings: WatchBinding[]): void {
    this.config = { ...config };
    this.sync(bindings);
  }

  sync(bindings: WatchBinding[]): void {
    if (this.disposed) return;

    const desired = new Map<string, WatchBinding>();
    for (const b of bindings) {
      desired.set(b.standingKey, b);
    }

    const cfgKey = `${this.config.nodeBin}\0${this.config.bridgePath}`;

    for (const [key, entry] of this.watchers) {
      const next = desired.get(key);
      if (!next || next.threadId !== entry.binding.threadId || entry.configKey !== cfgKey) {
        this.stopKey(key);
      }
    }

    for (const [key, binding] of desired) {
      if (!this.watchers.has(key)) {
        this.startBinding(binding, cfgKey);
      }
    }
  }

  getStates(): WatcherRuntimeState[] {
    return [...this.watchers.values()].map((w) => ({ ...w.state }));
  }

  getState(standingKey: string): WatcherRuntimeState | null {
    const w = this.watchers.get(standingKey);
    return w ? { ...w.state } : null;
  }

  /** The thread became free: its kept frames go now. */
  kickThread(threadId: string): void {
    for (const w of this.watchers.values()) if (w.binding.threadId === threadId) w.pump?.kick();
  }

  stopKey(standingKey: string): void {
    const entry = this.watchers.get(standingKey);
    if (!entry) return;
    this.watchers.delete(standingKey);
    entry.abort.abort();
    terminateChild(entry.child, this.config.killGraceMs ?? DEFAULT_KILL_GRACE_MS);
    entry.state = {
      ...entry.state,
      status: "stopped",
      pid: null,
      updatedAtMs: Date.now(),
    };
    this.callbacks.onStateChange?.(entry.state);
  }

  async stopAll(): Promise<void> {
    this.disposed = true;
    const entries = [...this.watchers.values()];
    this.watchers.clear();
    const grace = this.config.killGraceMs ?? DEFAULT_KILL_GRACE_MS;
    for (const entry of entries) {
      entry.abort.abort();
      terminateChild(entry.child, grace);
    }
    await Promise.allSettled(entries.flatMap((e) => [e.loopPromise, e.pump?.done]));
  }

  private startBinding(binding: WatchBinding, configKey: string): void {
    const abort = new AbortController();
    const initialState: WatcherRuntimeState = {
      standingKey: binding.standingKey,
      threadId: binding.threadId,
      status: "starting",
      pid: null,
      lastError: null,
      lastExitCode: null,
      updatedAtMs: Date.now(),
    };

    const entry: ManagedWatcher = {
      binding,
      configKey,
      abort,
      child: null,
      state: initialState,
      loopPromise: Promise.resolve(),
      pump: null,
    };

    this.watchers.set(binding.standingKey, entry);
    this.callbacks.onStateChange?.(initialState);
    // What an earlier life kept goes first; the pump starts with the outbox as it is.
    entry.pump = new DeliveryPump({
      outbox: this.outbox,
      binding,
      onWake: this.callbacks.onWake,
      ready: this.callbacks.ready,
      join: bridgeJoin(
        () => ({ ...this.config, lang: "en", env: childEnv() }),
        (msg) => this.callbacks.log?.warn(`${binding.standingKey}: ${msg}`),
      ),
      signal: abort.signal,
      retryMs: this.config.retryMs,
      holdMs: this.config.holdMs,
      onFailure: (msg) => {
        this.callbacks.log?.error(
          `failed to deliver wakeup for ${binding.standingKey} -> ${binding.threadId}, kept for retry: ${msg}`,
        );
        this.setState(entry, { lastError: `delivery failed, kept for retry: ${msg}` });
      },
    });
    entry.loopPromise = this.runLoop(entry);
  }

  private setState(entry: ManagedWatcher, patch: Partial<WatcherRuntimeState>): void {
    entry.state = {
      ...entry.state,
      ...patch,
      updatedAtMs: Date.now(),
    };
    this.callbacks.onStateChange?.(entry.state);
  }

  private async runLoop(entry: ManagedWatcher): Promise<void> {
    const backoff = this.config.backoffMs ?? DEFAULT_BACKOFF_MS;
    const respawnDelayMs = this.config.respawnDelayMs ?? DEFAULT_RESPAWN_DELAY_MS;
    const maxOutputBytes = this.config.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES;
    const killGraceMs = this.config.killGraceMs ?? DEFAULT_KILL_GRACE_MS;
    let failures = 0;

    while (!entry.abort.signal.aborted && !this.disposed) {
      const cfg = this.config;
      const args = [cfg.bridgePath, "watchdog-exit", entry.binding.standingKey, "--lang", "en"];

      const result = await this.spawnOnce(entry, cfg.nodeBin, args, maxOutputBytes, killGraceMs);
      const payload = result.stdout.trim();
      if (payload.length > 0) {
        // Printed is marked at the door, whatever the exit (a SIGTERM after the print too):
        // kept before anything else can fail, handed to BB by the pump while the watcher re-arms.
        this.outbox.hold(entry.binding, payload);
        entry.pump?.kick();
      }
      if (entry.abort.signal.aborted || this.disposed) break;
      if (result.exitCode === 0 && payload.length > 0) {
        failures = 0;
        this.setState(entry, { status: "starting", pid: null, lastExitCode: 0 });
        await sleepAbortable(respawnDelayMs, entry.abort.signal);
        continue;
      }

      const lastStderrLine = extractLastLine(result.stderr);

      const delayMs = backoff[Math.min(failures, backoff.length - 1)] ?? 15_000;
      failures += 1;
      const reason =
        result.errorMessage ??
        (lastStderrLine || (result.exitCode === 0 ? "socket released" : `exited with code ${result.exitCode}`));

      this.setState(entry, {
        status: "reconnecting",
        pid: null,
        lastExitCode: result.exitCode,
        lastError: reason,
      });

      if (failures <= 2 || failures % 10 === 0) {
        this.callbacks.log?.warn(
          `watcher ${entry.binding.standingKey} (${entry.binding.threadId}) reconnecting in ${delayMs}ms: ${reason}`,
        );
      }

      await sleepAbortable(delayMs, entry.abort.signal);
    }
  }

  private spawnOnce(
    entry: ManagedWatcher,
    nodeBin: string,
    args: string[],
    maxOutputBytes: number,
    killGraceMs: number,
  ): Promise<{ exitCode: number | null; stdout: string; stderr: string; errorMessage: string | null }> {
    return new Promise((resolve) => {
      if (entry.abort.signal.aborted) {
        resolve({ exitCode: null, stdout: "", stderr: "", errorMessage: "aborted" });
        return;
      }

      let child: ChildProcess;
      try {
        child = spawn(nodeBin, args, {
          env: { ...childEnv(), ...PARTS_ENV },
          stdio: ["ignore", "pipe", "pipe"],
          windowsHide: true,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        resolve({ exitCode: null, stdout: "", stderr: "", errorMessage: msg });
        return;
      }

      entry.child = child;
      this.setState(entry, {
        status: "starting",
        pid: child.pid ?? null,
      });

      const stdoutChunks: Buffer[] = [];
      const stderrChunks: Buffer[] = [];
      let stdoutBytes = 0;
      let stderrBytes = 0;
      let settled = false;

      const finish = (
        exitCode: number | null,
        errorMessage: string | null,
      ) => {
        if (settled) return;
        settled = true;
        entry.abort.signal.removeEventListener("abort", onAbort);
        if (entry.child === child) entry.child = null;
        resolve({
          exitCode,
          stdout: Buffer.concat(stdoutChunks).toString("utf8"),
          stderr: Buffer.concat(stderrChunks).toString("utf8"),
          errorMessage,
        });
      };

      const onAbort = () => {
        terminateChild(child, killGraceMs);
      };
      entry.abort.signal.addEventListener("abort", onAbort, { once: true });

      child.stdout?.on("data", (chunk: Buffer) => {
        if (stdoutBytes >= maxOutputBytes) return;
        const take = chunk.subarray(0, maxOutputBytes - stdoutBytes);
        stdoutChunks.push(take);
        stdoutBytes += take.length;
      });

      child.stderr?.on("data", (chunk: Buffer) => {
        const text = chunk.toString("utf8");
        if (
          entry.state.status === "starting" &&
          text.includes("listening on")
        ) {
          this.setState(entry, { status: "listening", lastError: null });
        }
        if (stderrBytes >= 32 * 1024) return;
        const take = chunk.subarray(0, 32 * 1024 - stderrBytes);
        stderrChunks.push(take);
        stderrBytes += take.length;
      });

      child.on("error", (err) => {
        finish(null, err.message);
      });

      child.on("close", (code) => {
        finish(code, null);
      });
    });
  }
}

function terminateChild(child: ChildProcess | null, graceMs: number): void {
  if (!child || child.exitCode !== null || child.killed) return;
  try {
    child.kill("SIGTERM");
  } catch {
    return;
  }
  const timer = setTimeout(() => {
    if (child.exitCode === null) {
      try {
        child.kill("SIGKILL");
      } catch {
        // ignore
      }
    }
  }, graceMs);
  timer.unref();
}

function extractLastLine(text: string): string {
  const lines = text
    .split(/\r?\n/u)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.at(-1) ?? "";
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
