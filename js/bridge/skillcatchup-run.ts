// Existing updater as argv, never shell or a second unpacker (#10122, @nks/nks-dev).
import { spawn } from "node:child_process";
import { homedir } from "node:os";

import { currentScope } from "../shared/scope.ts";
import { TOKEN_ENV } from "../shared/seam.ts";

/** The one installer release this catch-up was observed with: npx takes the latest by itself. */
export const SKILLS_CLI = "1.12.2";
/** The installer's refusal over critical skills.sh audit findings, before any write. */
export const AUDIT_BLOCKED = "updater_audit_blocked";

export function runSkillUpdater(
  args: string[],
  timeout = 20000,
  allowed: () => boolean = () => true,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const env: NodeJS.ProcessEnv = { ...process.env, ...currentScope().origin?.env };
    delete env[TOKEN_ENV]; // the external installer has no use for the graph bearer
    // Non-interactive as an agent, not by `add --yes`: that flag also consents to critical audit
    // findings, and such consent is a person's (observed on 1.12.2).
    env.AI_AGENT ||= "opencode";
    const child = spawn("npx", ["--yes", `skills@${SKILLS_CLI}`, ...args], {
      cwd: homedir(),
      env,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let output = "",
      expired = false;
    const collect = (data: Buffer): void => {
      output = (output + data.toString()).slice(-65536);
    };
    child.stdout.on("data", collect);
    // npm notices are not the CLI's version stdout; the audit refusal names its code here alone.
    let errors = "";
    child.stderr.on("data", (data: Buffer) => {
      errors = (errors + data.toString()).slice(-65536);
    });
    const kill = (signal: NodeJS.Signals): void => {
      try {
        if (child.pid) process.kill(-child.pid, signal);
      } catch {
        /* already exited */
      }
    };
    const abort = (reason: string): void => {
      if (expired) return;
      expired = true;
      clearTimeout(timer);
      clearInterval(watch);
      kill("SIGTERM");
      // npm may exit before its child; keep this fence even after that parent's close.
      setTimeout(() => {
        kill("SIGKILL");
        reject(new Error(reason));
      }, 250);
    };
    const timer = setTimeout(() => abort("updater_timeout"), timeout);
    const watch = setInterval(() => {
      if (!allowed()) abort("updater_stopped");
    }, 100);
    child.once("error", () => {
      clearTimeout(timer);
      clearInterval(watch);
      reject(new Error("updater_unavailable"));
    });
    child.once("close", (code) => {
      if (expired) return;
      clearTimeout(timer);
      clearInterval(watch);
      if (code && errors.includes("[SKILLS_AUDIT_BLOCKED]")) reject(new Error(AUDIT_BLOCKED));
      else if (code !== 0) reject(new Error(`updater_exit_${code ?? "signal"}`));
      else resolve(output.trim());
    });
  });
}
