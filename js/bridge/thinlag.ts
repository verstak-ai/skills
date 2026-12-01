// The lag a new daemon session hears in its first tool reply (update.ts pendNotice): the release
// lag the daemon knows, and its own thin bridge being of an older version than the daemon — a
// long-lived harness session that kept its bridge across a daemon handover (graph @nks/nks-dev,
// node #11593). Called in the session's scope: the words are in its language.
import { AGY } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { compareVersions } from "../shared/semver.ts";
import { BUILD } from "./build.ts";
import { pendNotice } from "./update.ts";

/** Pends the lines for the session's first reply, if there is anything to tell. */
export function noteSessionLag(release: string | null, thinBuild: string): void {
  const older = compareVersions(thinBuild, BUILD) < 0;
  const lines = [release, older ? words(AGY).thinNotice(thinBuild, BUILD) : ""].filter(Boolean);
  if (lines.length) pendNotice(lines.join("\n"));
}
