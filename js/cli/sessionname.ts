// A Claude Code hook names the harness session to the bridge of its own Claude Code process
// (graph @nks/nks-dev, node #12751): the session_id of the hook's input and the pids above the
// hook — the daemon binds it to the thin bridges whose parent is one of them
// (bridge/session-hook-host.ts). Every hook event says it again: a /clear or a resume names a new
// session in the same process. No daemon, no id — nothing; never fails the hook.
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

import { envName, HOME_DIR } from "../delivery/index.ts";
import { seamSocketPath } from "../shared/seam-entrance.ts";
import { sendHook } from "../shared/seam-hook-client.ts";
import { VERSION } from "../shared/version.ts";

const TIMEOUT_MS = Number(process.env[envName("SESSION_HOOK_TIMEOUT_MS")]) || 500;
/** The hook runs under the harness through at most a shell or two. */
const DEPTH = 4;

/** The pids above this process, nearest first; ps unreadable — what was read. */
export function ancestors(): number[] {
  const out: number[] = [];
  let pid = process.ppid;
  while (pid > 1 && out.length < DEPTH) {
    out.push(pid);
    try {
      pid = Number(
        execFileSync("ps", ["-o", "ppid=", "-p", String(pid)], {
          encoding: "utf8",
          windowsHide: true,
        }),
      );
    } catch {
      break;
    }
  }
  return out;
}

export async function nameSession(input: {
  session_id?: unknown;
  hook_event_name?: unknown;
  cwd?: unknown;
}): Promise<void> {
  const id = typeof input.session_id === "string" ? input.session_id.trim() : "";
  if (!id) return;
  const authDir = process.env[envName("BRIDGE_AUTH_DIR")] || join(homedir(), HOME_DIR);
  const cwd = typeof input.cwd === "string" && input.cwd ? input.cwd : process.cwd();
  await sendHook(
    seamSocketPath(authDir),
    cwd,
    `v${VERSION}+session-hook`,
    {
      harness: "claude-code",
      event: String(input.hook_event_name ?? ""),
      session_id: id,
      ancestors: ancestors(),
    },
    TIMEOUT_MS,
  ).catch(() => null);
}
