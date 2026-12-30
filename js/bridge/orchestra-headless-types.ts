// The common shape of a harness the bridge raises without a window (graph @nks/nks-dev, node
// #12904): what its offer adds, how it launches and continues a session by id, how its events
// tell the session and the turn's end. Each harness is one HeadlessKind.

/** The harnesses raised by this adapter. */
export const HEADLESS_NAMES = ["pi", "claude", "codex", "agy"] as const;
export type HeadlessName = (typeof HEADLESS_NAMES)[number];

/** A headless offer of an adapter-bridge description. */
export interface HeadlessSpec {
  harness: HeadlessName;
  /** The absolute binary, else the harness's name on the daemon's PATH. */
  bin: string | null;
  /** pi: the delivery's extension to load (-e). */
  extension?: string | null;
  /** claude: --permission-mode. */
  permission_mode?: string | null;
  /** codex: the sandbox policy (-s at the launch, sandbox_mode at a resume). */
  sandbox?: string | null;
  /** agy: --mode. */
  mode?: string | null;
  /** agy: --print-timeout, a duration. */
  print_timeout?: string | null;
}

/** What the events said so far: the session id and the turn's end — "completed" for a clean
 * one, else the harness's own word for it. */
export interface TurnRead {
  session?: string;
  final?: string;
}

/** What one launch passes. The session id: the launch's own where the harness takes one at its
 * start (`presetSession`), else none — the first event names it; a continuation returns to the
 * slept one (`resume`). */
export interface HeadlessLaunch {
  spec: HeadlessSpec;
  /** What `ready` found beside the binary. */
  found: Record<string, string>;
  model: string;
  brief: string;
  session: string | undefined;
  resume: boolean;
  /** This launch's own mark: the argv carries it as the token after `markFlag`. */
  mark: string;
  /** The run's tree's shared git-dir: a sandbox must let its commits in (#10777). */
  gitDir: string | null;
  temporary?: boolean;
  /** The run's bridge's whole environment (orchestra-headless-bridge.ts `bridgeEnv`): this
   * daemon's auth dir, its server and language, the call's pair — handed through the harness's
   * own channel, never left to what it passes on (Codex, #12905). */
  bridge: Record<string, string>;
}

export interface HeadlessKind {
  /** The offer's own keys beside models and bin. */
  keys: readonly string[];
  /** The harness takes a session id of ours at its start; else the first event names it. */
  presetSession: boolean;
  /** The flag whose value is the launch's mark — what proves a process ours after a restart;
   * a session id proves nothing, a person resumes the same session by it. */
  markFlag: string;
  /** The argv token after `markFlag` for the launch's own unique value; `dir` — the run's
   * private directory. */
  mark(value: string, dir: string): string;
  /** The offer's own values; null — a broken offer. */
  extras(offer: Record<string, unknown>): Partial<HeadlessSpec> | null;
  /** Whether the model has the form this harness takes. */
  model(model: string): boolean;
  /** What the launch needs beyond the binary, as it lies on this machine; a code — refused. */
  ready(spec: HeadlessSpec): { found: Record<string, string> } | { code: string };
  argv(launch: HeadlessLaunch): string[];
  /** The turn as the parsed event lines tell it. */
  turn(events: Record<string, unknown>[]): TurnRead;
  /** A turn's failed end may leave the process alive (agy, #12907): ended past a grace. */
  hangsAfterError?: boolean;
  /** A terminal failure written only to `mark` without a `result` event (agy 429 + timer, #13218). */
  logFailure?: (markPath: string) => { final: string; markEnd: number } | null;
}
