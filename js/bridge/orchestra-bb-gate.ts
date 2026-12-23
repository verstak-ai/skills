// The bb half of a call's admission, one for a fresh raise and for the repeat of a failed launch
// (graph @nks/nks-dev, #13431, #13826): bb answers, the description names the checkout, its cover
// is the call's graph and role, bb has a project for it. Read anew each tact, nothing is taken.
import { basename } from "node:path";

import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { bbHostFile, type BbProjects, bbProjects, bbReady, type BbSpec } from "./orchestra-bb.ts";
import type { Launcher } from "./orchestra-launcher-types.ts";
import { checkoutFor, coverRefusal, homeOf } from "./orchestra-raise-gates.ts";

/** bb's projects as one tact read them. */
export interface BbSeen {
  projects?: BbProjects | string;
}

export async function bbGate(
  own: Launcher,
  spec: BbSpec,
  row: Record<string, unknown>,
  canon: (name: string) => Promise<string | null>,
  seen: BbSeen,
  onVersion?: (v: string) => void,
): Promise<
  { repository: string; worktree: string; project: string } | { code: string; hint?: string }
> {
  const w = words(ORCHESTRA);
  const br = await bbReady(spec, onVersion);
  if ("code" in br) return br;
  const projects = (seen.projects ??= await bbProjects(br.bin));
  if (projects === "bb_host_unknown") return { code: projects, hint: w.bbHostHint(bbHostFile()) };
  if (typeof projects === "string") return { code: projects };
  const realm = String(row.realm),
    karta = Number(row.karta);
  const repository = String(row.repository ?? "").trim();
  const home = homeOf(own, realm, karta);
  const worktree = checkoutFor(own, repository, projects.checkouts, home);
  if (typeof worktree !== "string") return worktree;
  const uncovered = await coverRefusal(worktree, realm, karta, canon, !!home);
  if (uncovered) return { code: uncovered };
  const project = projects.projectOf(worktree, repository);
  return project
    ? { repository, worktree, project }
    : { code: "bb_project_missing", hint: w.bbProjectHint(basename(worktree), worktree) };
}
