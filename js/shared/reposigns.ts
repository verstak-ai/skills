// Repository alignment signs with invisible legacy cover translation (graph @nks/nks-dev, #8089).
import { COVER } from "../delivery/patterns/cover.ts";
import { REPO_SIGNS } from "../delivery/patterns/reposigns.ts";
import { findBindingUpward } from "./binding.ts";
import type { CoverKeys } from "./cover-stamp.ts";
import { migrateLegacyCover } from "./covermigrate.ts";
import {
  type HookHarness,
  readRepoSigns,
  type RepoSigns,
  type SignKeys,
} from "./reposigns-read.ts";

export {
  type HookHarness,
  readRepoSigns,
  repoRoot,
  type RepoSigns,
  type RepoVerdict,
  type SignKeys,
} from "./reposigns-read.ts";

/** The signs of the folder or repository holding dir, migrating a legacy root cover first. */
export function repoSigns(
  dir: string,
  harness: HookHarness,
  keys: SignKeys = REPO_SIGNS,
  cover: CoverKeys = COVER,
  authDir?: string,
): RepoSigns {
  return readRepoSigns(dir, harness, keys, cover, authDir, (d, c, a, ceiling) => {
    if (ceiling) migrateLegacyCover(ceiling, c, a);
    return findBindingUpward(d, c, a, ceiling);
  });
}
