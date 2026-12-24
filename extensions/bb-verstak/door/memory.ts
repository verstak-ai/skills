// What the door keeps between lives of the host and what the host gives it.
import type { Outcome } from "./install.ts";
import type { NodeLook } from "./look.ts";
import type { Lang } from "./product.ts";

export interface DoorMemory {
  /** The core has stood here: gone now, it was taken away by the person. */
  seen?: boolean;
  /**
   * The door's own installation was begun and is not whole: cut by a stop of BB, or ended short
   * with the core's file already home. The file by itself is no proof of an installation.
   */
  begun?: boolean;
  /** The last one that came to an end; none while one is under way. */
  outcome?: Outcome;
  at?: number;
}
export type Answer = Outcome | { kind: "stands"; version: string } | { kind: "own_path" };

export interface DoorOptions {
  /** `<host>@<version>`. */
  door: string;
  /** The host's directory for this plugin's files. */
  dir(): string;
  /** Where the core is looked for; `own` — a place the person named themselves. */
  bridge(): Promise<{ path: string; own: boolean }>;
  /** `auto` — whether the door may install by itself. */
  choices(): Promise<{ auto: boolean; lang: Lang; orchestra: boolean }>;
  memory: { get(): Promise<DoorMemory>; set(m: DoorMemory): Promise<void> };
  /** The core stands: bring to life what waited for it. */
  onReady(): Promise<void>;
  /** An outcome nobody asked for, when it differs from the last one. */
  tell(o: Outcome): void;
  log(message: string): void;
  findNode?: () => Promise<NodeLook>;
  retryMs?: readonly number[];
  lookMs?: number;
}

export const RETRY_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000] as const;
export const LOOK_MS = 60_000;
/** Outcomes after which the door goes on by itself. */
export const PASSING = new Set(["network", "node"]);

/** What makes an outcome another one for the person. */
export const sign = (o: Outcome | undefined): string =>
  o ? JSON.stringify([o.kind, o.node, o.events.map((e) => [e.event, e.code])]) : "";

export function rest(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const end = (): void => {
      clearTimeout(timer);
      signal.removeEventListener("abort", end);
      resolve();
    };
    const timer = setTimeout(end, ms);
    signal.addEventListener("abort", end, { once: true });
  });
}
