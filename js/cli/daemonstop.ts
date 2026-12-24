// The machine daemon put down for an uninstallation (#14570, @nks/nks-dev). It is the process that
// answers at the seam as this delivery's daemon, not a pid read from a file. SIGTERM: it ends its
// sessions' calls and leaves the records of their seats; on Windows the signal cuts at once.
import { ownPidAlive } from "../shared/seam-entrance.ts";
import { iw, type Reporter } from "./installsay.ts";
import { machine } from "./status.ts";

const WAIT_MS = 20_000;

export async function stopDaemon(authDir: string, say: Reporter): Promise<boolean> {
  const { daemon } = await machine(authDir);
  if (!daemon) return true;
  const { pid } = daemon;
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    /* it left by itself */
  }
  const until = Date.now() + WAIT_MS;
  while (ownPidAlive(pid) && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
  const gone = !ownPidAlive(pid);
  say.event("step", gone ? "daemon.removed" : "daemon.failed", gone ? {} : { needs: "person" });
  say.words(gone ? iw().daemonStopped(pid) : iw().notRemoved(`pid ${pid}`, "SIGTERM"));
  return gone;
}
