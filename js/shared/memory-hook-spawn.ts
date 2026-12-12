// Lightweight detached spawner for the background safety memory hook (#12994),
// safe to import from tiny standalone hook bundles without pulling in the bridge engine.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import {
  BRIDGE_FILE,
  BRIDGE_SKILL,
  envName,
  HOME_BRIDGE_FILE,
  HOME_DIR,
} from "../delivery/product.ts";
import { bridgeRuntime } from "./bridge-runtime.ts";

const defaultAuthDir = (): string =>
  process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join(homedir(), HOME_DIR);

export interface DetachedMemorySyncPayload {
  cwd: string;
  authDir?: string;
  serverUrl?: string;
  trigger: "user_word" | "session_end";
  userPrompt?: string;
  previousAssistantReply?: string;
  transcriptPath?: string;
}

function locateBridgeBinary(authDir: string): string | null {
  const fromEnv = process.env[envName("BRIDGE_SCRIPT")]?.trim();
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT?.trim();
  if (pluginRoot) {
    const inPlugin = join(pluginRoot, "skills", BRIDGE_SKILL, "scripts", BRIDGE_FILE);
    if (existsSync(inPlugin)) return inPlugin;
  }
  const inAuth = join(authDir, HOME_BRIDGE_FILE);
  if (existsSync(inAuth)) return inAuth;
  const inHome = join(homedir(), HOME_DIR, HOME_BRIDGE_FILE);
  if (existsSync(inHome)) return inHome;
  return null;
}

export function spawnDetachedMemorySync(payload: DetachedMemorySyncPayload): boolean {
  const authDir = payload.authDir || defaultAuthDir();
  const binary = locateBridgeBinary(authDir);
  if (!binary) return false;
  const rt = bridgeRuntime();
  try {
    const child = spawn(rt.bin, [binary, "memory-sync"], {
      cwd: payload.cwd,
      detached: true,
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true,
      env: { ...rt.env, [envName("BRIDGE_AUTH_DIR")]: authDir },
    });
    child.stdin?.write(`${JSON.stringify({ ...payload, authDir })}\n`);
    child.stdin?.end();
    child.unref();
    return true;
  } catch {
    return false;
  }
}
