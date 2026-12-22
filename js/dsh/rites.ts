// The push and merge lines of a dsh session (graph @nks/nks-dev, node #11071): after a call of
// dsh's shell tool the outcome is judged by the rule OpenCode's and Claude Code's deliveries use
// (shared/ritenotes.ts, shared/ritualjudge.ts) — a visible refusal vetoes, a quiet push is judged
// by git's state in the session's directory, a push of tags only wakes nothing — and the lines
// reach the live session as one next-turn message (plugin.ts). The call's form — exec.name
// "bash", exec.arguments.command, a foreground result.value with exitCode, stdout.text and
// stderr.text — is read from the types and code of the installed @deepseek-ai/dsh 0.2.2-rc.1
// (dsh-tools events.d.ts, dsh-tool-bash), not observed live.
/* eslint-disable @typescript-eslint/no-explicit-any -- dsh SDK objects without a schema */
import { COVER, envName } from "../delivery/index.ts";
import { backfillLocalOrigin } from "../shared/binding.ts";
import { repoRoot } from "../shared/reposigns.ts";
import { shellNotes, type ShellRite } from "../shared/ritenotes.ts";
import { ritualCover } from "../shared/ritualcover.ts";
import { merged, pushed, pushedTo, type ShellCall } from "../shared/ritualjudge.ts";
import { seamSocketPath } from "../shared/seam-entrance.ts";
import { sendHook } from "../shared/seam-hook-client.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { VERSION } from "../shared/version.ts";

/** dsh's shell tools by their model-facing name. */
const SHELLS = new Set<unknown>(["bash"]);
const TIMEOUT_MS = Number(process.env[envName("SESSION_HOOK_TIMEOUT_MS")]) || 250;
const HOOK_BUILD = `v${VERSION}+dsh-plugin`;

const textOf = (s: any): string => (typeof s?.text === "string" ? s.text : "");

/** The shell call a finished tool call shows; another tool, a failure, a background job — null. */
export function shellCall(exec: any, result: any): ShellCall | null {
  if (!SHELLS.has(exec?.name) || !result || result.isError) return null;
  const command: unknown = exec?.arguments?.command;
  const v = result.value;
  if (typeof command !== "string" || !v || typeof v !== "object") return null;
  if (v.kind !== undefined && v.kind !== "foreground") return null; // still running: no outcome
  const exit = typeof v.exitCode === "number" ? v.exitCode : null;
  return { command, output: `${textOf(v.stdout)}\n${textOf(v.stderr)}`, exit };
}

export type { ShellRite } from "../shared/ritenotes.ts";

export interface RiteOutcome {
  kinds: ShellRite[];
  text: string;
}

/** The ritual kinds and text the call calls for in dir; none — null (#13194). */
export function riteOutcome(
  exec: unknown,
  result: unknown,
  dir: string,
  authDir = authDirFromEnv(),
  skip: (kind: ShellRite) => boolean = () => false,
): RiteOutcome | null {
  const call = shellCall(exec, result);
  if (!call) return null;
  if (pushed(call, dir)) {
    const top = repoRoot(dir);
    if (top) backfillLocalOrigin(top, authDir);
    void sendHook(
      seamSocketPath(authDir),
      dir,
      HOOK_BUILD,
      { harness: "dsh", event: "PostToolUse", cwd: dir, shell_calls: [call] },
      TIMEOUT_MS,
    );
  }
  const cover = ritualCover(dir, COVER, authDir);
  if (!cover) return null;
  const to = cover.on.has("push") ? pushedTo(call, dir) : null;
  const hasPush = to === "branch" && !skip("push");
  const hasMerge = (to === "trunk" || (cover.on.has("merge") && merged(call))) && !skip("merge");
  const notes = shellNotes(cover, call, dir, (kind) =>
    kind === "push" ? (to === "trunk" ? !hasMerge : !hasPush) : !hasMerge,
  );
  if (!notes.length) return null;
  const kinds: ShellRite[] = [];
  if (hasPush) kinds.push("push");
  if (hasMerge) kinds.push("merge");
  return { kinds, text: notes.join("\n\n") };
}

/** The lines the call calls for in the session's directory dir; none — null. */
export function riteLines(
  exec: unknown,
  result: unknown,
  dir: string,
  authDir = authDirFromEnv(),
  skip?: (kind: ShellRite) => boolean,
): string | null {
  return riteOutcome(exec, result, dir, authDir, skip)?.text ?? null;
}

/* eslint-enable @typescript-eslint/no-explicit-any */
