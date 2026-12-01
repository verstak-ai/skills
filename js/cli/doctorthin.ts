// A long-lived thin bridge older than the daemon (graph @nks/nks-dev, node #11593): the daemon
// handed over to a newer build, a session's thin bridge kept running the old one. doctor names
// each such session from the daemon's snapshot; the session itself hears it in a tool reply.
import { AGY, type AgyWords } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { compareVersions } from "../shared/semver.ts";
import { machine } from "./status.ts";
import { todo } from "./subwords.ts";

type Out = (s: string) => void;
const aw = (): AgyWords => words(AGY);

/** Sessions whose thin build is of an older version than the daemon's; unknown builds are not judged. */
export async function thinLagReport(out: Out, authDir: string): Promise<void> {
  const m = await machine(authDir);
  const daemon = m.daemon?.build ?? "";
  for (const s of m.sessions)
    if (compareVersions(s.build, daemon) < 0)
      out(`${todo()} ${aw().thinBehind(s.thin_pid, s.build, daemon, s.harness)}`);
}
