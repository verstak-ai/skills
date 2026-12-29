import { type Run, writeRuns } from "./orchestra-runs.ts";
import { removeUnlaunched } from "./orchestra-tree-drop.ts";

export async function refuseRun(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  why: string,
): Promise<string> {
  const r = runs[key];
  r.state = "refused";
  r.why = why;
  writeRuns(authDir, runs);
  if (!r.tree) return why; // refused before anything was laid
  const kept = await removeUnlaunched(authDir, runs, key);
  r.tree.state = kept ? "retained" : "removed";
  if (kept) r.tree.why = kept;
  writeRuns(authDir, runs);
  return kept ? `${why}, ${kept}` : why;
}
