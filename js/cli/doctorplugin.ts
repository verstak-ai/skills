// The OpenCode plugin against a bridge that stands alone, no packaged plugin beside it (graph
// @nks/nks-dev, node #11531): the home bridge may become the release by another way while the
// plugin stays an older build. Its version is compared with the bridge's own: an older one is
// named as lagging with the way to lay the release's; unknown or the same — as before.
import { readFileSync } from "node:fs";

import { DOCTOR } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { compareVersions } from "../shared/semver.ts";
import { buildOfFile, VERSION, versionIn } from "../shared/version.ts";

export function pluginAgainstBridge(copy: string): string {
  const w = words(DOCTOR);
  let v: string | null;
  try {
    v = versionIn(readFileSync(copy, "utf8"));
  } catch {
    return w.ocUnreadable(copy);
  }
  if (!v || compareVersions(v, VERSION) >= 0) return w.ocNoPackaged(copy);
  return w.ocBehind(copy, buildOfFile(copy) ?? `v${v}`, VERSION);
}
