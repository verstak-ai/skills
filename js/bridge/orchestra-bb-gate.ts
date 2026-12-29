// The bb half of a call's admission, one for a fresh raise and for the repeat of a failed launch
// (graph @nks/nks-dev, #13431, #13826): bb answers, the description names the checkout, its cover
// is the call's graph and role, bb has a project for it. Read anew each tact, nothing is taken.
import { mkdirSync, realpathSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { ORCHESTRA } from "../delivery/index.ts";
import { PRODUCT } from "../delivery/product.ts";
import { words } from "../shared/lang.ts";
import {
  bbHostFile,
  type BbProjects,
  bbProjects,
  bbReady,
  bbRun,
  type BbSpec,
} from "./orchestra-bb.ts";
import type { Launcher } from "./orchestra-launcher-types.ts";
import { checkoutFor, coverRefusal, homeOf } from "./orchestra-raise-gates.ts";
import { directory } from "./orchestra-tree-check.ts";

/** bb's projects as one tact read them. */
export interface BbSeen {
  projects?: BbProjects | string;
}

// BB rejects unmanaged paths in Personal (#13826). Use a dedicated empty project as
// the filing location only; the environment is always the individual run's folder.
export async function temporaryProject(
  bin: string,
): Promise<{ project: string } | { code: string }> {
  let root: string;
  try {
    const data = dirname(bbHostFile());
    mkdirSync(data, { recursive: true, mode: 0o700 });
    // The data directory may be an alias, but the dedicated leaf must be a directory itself.
    root = join(realpathSync.native(data), `${PRODUCT}-runs`);
    mkdirSync(root, { recursive: true, mode: 0o700 });
    if (!directory(root)) return { code: "bb_project_root_unavailable" };
  } catch {
    return { code: "bb_project_root_unavailable" };
  }
  const known = await bbProjects(bin);
  if (typeof known === "string") return { code: known };
  const existing = known.projectOf(root, "");
  if (existing) return { project: existing };
  const created = await bbRun(
    bin,
    ["project", "create", "--name", PRODUCT, "--root", root, "--json"],
    undefined,
    10_000,
  );
  if (created.code !== 0) return { code: "bb_project_create_failed" };
  const listed = await bbProjects(bin);
  if (typeof listed === "string") return { code: listed };
  const project = listed.projectOf(root, "");
  return project ? { project } : { code: "bb_project_missing" };
}

export async function bbGate(
  own: Launcher,
  spec: BbSpec,
  row: Record<string, unknown>,
  short: (name: string) => Promise<string | null>,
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
  if (!home && !repository) return { repository, worktree: "", project: "" };
  const worktree = checkoutFor(own, repository, projects.checkouts, home);
  if (typeof worktree !== "string") return worktree;
  const uncovered = await coverRefusal(worktree, realm, karta, short, !!home);
  if (uncovered) return { code: uncovered };
  const project = projects.projectOf(worktree, repository);
  return project
    ? { repository, worktree, project }
    : { code: "bb_project_missing", hint: w.bbProjectHint(basename(worktree), worktree) };
}
