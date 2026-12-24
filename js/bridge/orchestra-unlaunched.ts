// A taken call is no longer in the queue: a launch that never started waits by its own row.
import { type Run, writeRuns } from "./orchestra-runs.ts";

export const LAUNCH_TRIES = 3;

export function unlaunched(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  why: string,
  by?: { project: string; provider: string; bin?: string; unsure?: boolean },
  count = true,
): string {
  const run = runs[key];
  const past = run.relaunch;
  delete run.bb;
  run.state = "preparing";
  run.why = why;
  const fails = (past?.fails ?? 0) + (count ? 1 : 0);
  run.relaunch = { ...(by ?? past), fails, taken: past?.taken ?? run.at };
  writeRuns(authDir, runs);
  return fails < LAUNCH_TRIES ? `${why}, retry` : why;
}
