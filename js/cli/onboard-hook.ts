// Thin Claude Code SessionStart hook for startup onboarding invites and compaction recovery
// (graph @nks/nks-dev, nodes #12882, #12883, #7320): delegates over the local seam to the
// machine daemon and falls back to local evaluation when no daemon is up yet.
import { readFileSync } from "node:fs";

import { envName, ONBOARD_START } from "../delivery/index.ts";
import { hookClientCapabilities } from "../shared/dev-oracle.ts";
import { words } from "../shared/lang.ts";
import { evaluateLifecycleHook } from "../shared/lifecycle-hook.ts";
import { repoSigns } from "../shared/reposigns.ts";
import type { SeamLifecycleHookRequest } from "../shared/seam.ts";
import { seamSocketPath } from "../shared/seam-entrance.ts";
import { sendHook } from "../shared/seam-hook-client.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { VERSION } from "../shared/version.ts";
import { ancestors } from "./sessionname.ts";

const TIMEOUT_MS = Number(process.env[envName("SESSION_HOOK_TIMEOUT_MS")]) || 300;
const HOOK_BUILD = `v${VERSION}+onboard-hook`;

interface HookInput {
  cwd?: unknown;
  source?: unknown;
  session_id?: unknown;
}

function hookInput(): HookInput {
  try {
    if (!process.stdin.isTTY) return (JSON.parse(readFileSync(0, "utf8")) as HookInput) ?? {};
  } catch {}
  return {};
}

async function main(): Promise<void> {
  try {
    const input = hookInput();
    const dir =
      typeof input.cwd === "string" && input.cwd
        ? input.cwd
        : process.env.CLAUDE_PROJECT_DIR || process.cwd();
    const source = typeof input.source === "string" && input.source ? input.source : "startup";
    const authDir = authDirFromEnv();
    const sessionId = typeof input.session_id === "string" ? input.session_id.trim() : "";

    // For non-compact startup, onboard.mjs only speaks the unattached invite (rituals.mjs speaks startWord).
    if (source !== "compact" && repoSigns(dir, "claude-code").verdict !== "invite") {
      process.exitCode = 0;
      return;
    }

    const lang = process.env[envName("BRIDGE_LANG")];
    const capabilities = hookClientCapabilities(dir, authDir);
    const req: SeamLifecycleHookRequest = {
      harness: "claude-code",
      event: "SessionStart",
      cwd: dir,
      source,
      ...(lang ? { lang } : {}),
      ...(sessionId ? { session_id: sessionId, ancestors: ancestors() } : {}),
      ...(capabilities ? { capabilities } : {}),
    };
    const daemonReply = await sendHook(seamSocketPath(authDir), dir, HOOK_BUILD, req, TIMEOUT_MS);
    const reply = daemonReply?.evaluated ? daemonReply : evaluateLifecycleHook(req, { authDir });
    const text =
      source === "compact"
        ? reply.messages?.join("\n")
        : repoSigns(dir, "claude-code").verdict === "invite"
          ? (reply.messages?.[0] ?? words(ONBOARD_START).start())
          : null;
    if (text) process.stdout.write(`${text}\n`);
  } catch {
    /* a hook never fails session start */
  }
  process.exitCode = 0;
}

void main();
