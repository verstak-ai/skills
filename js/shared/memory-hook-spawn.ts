// Lightweight detached spawner and delegation detector for the background safety memory hook
// (#12994, #13173, #13174), safe to import from tiny standalone hook bundles (< 64 KB).
import { spawn } from "node:child_process";
import { closeSync, existsSync, openSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

import {
  BRIDGE_FILE,
  BRIDGE_SKILL,
  envName,
  HOME_BRIDGE_FILE,
  HOME_DIR,
} from "../delivery/product.ts";
import { SPAWN_LINE, tool } from "../delivery/protocol.ts";
import { bridgeRuntime } from "./bridge-runtime.ts";
import type { Adapter } from "./oracle-evidence.ts";
import { envOf } from "./scope.ts";

const defaultAuthDir = (): string =>
  envOf(envName("BRIDGE_AUTH_DIR"))?.trim() || join(homedir(), HOME_DIR);

export interface DetachedMemorySyncPayload {
  adapter?: Adapter;
  leaf?: string;
  cwd: string;
  authDir?: string;
  serverUrl?: string;
  sessionId?: string;
  trigger: "user_word" | "session_end";
  userPrompt?: string;
  previousAssistantReply?: string;
  transcriptPath?: string;
  delegated?: boolean;
}

const ORCHESTRA_WORKTREE_RE = /(?:^|[/\\])\.worktrees[/\\]orchestra-[^/\\]+(?:[/\\]|$)/i;
const STAND_TOOL = tool("stand");

function readBytesAt(path: string, start: number, len: number): string {
  const buf = Buffer.alloc(len);
  const fd = openSync(path, "r");
  try {
    const got = readSync(fd, buf, 0, len, start);
    return buf.subarray(0, got).toString("utf8");
  } finally {
    closeSync(fd);
  }
}

function lineHasDelegatedMarker(line: string): boolean {
  try {
    const row = JSON.parse(line) as {
      type?: string;
      role?: string;
      isSidechain?: boolean;
      content?: unknown;
      message?: { role?: string; content?: unknown };
    };
    if (row.isSidechain) return true;
    const msg = row.message ?? row;
    const role = String(msg.role ?? row.type ?? "");
    const content = msg.content;
    if (role === "user") {
      const text =
        typeof content === "string"
          ? content
          : Array.isArray(content)
            ? content
                .map((c) =>
                  (c as { type?: string; text?: string })?.type === "text"
                    ? ((c as { text?: string }).text ?? "")
                    : "",
                )
                .join("\n")
            : "";
      return text.trimStart().startsWith(SPAWN_LINE);
    }
    if (role === "assistant" && Array.isArray(content)) {
      for (const item of content) {
        const c = item as { type?: string; name?: string; input?: unknown; arguments?: unknown };
        if (
          (c.type === "tool_use" || c.type === "toolCall") &&
          typeof c.name === "string" &&
          (c.name === STAND_TOOL || c.name.endsWith(`__${STAND_TOOL}`))
        ) {
          const raw = c.input ?? c.arguments;
          const parsed = typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw;
          const sat = (parsed as { satellite_of?: unknown } | null)?.satellite_of;
          if (typeof sat === "string" && sat.trim()) return true;
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function hasDelegatedTranscriptMarker(transcriptPath?: string): boolean {
  if (!transcriptPath) return false;
  if (basename(transcriptPath).startsWith("agent-") || /[/\\]subagents[/\\]/i.test(transcriptPath))
    return true;
  try {
    const size = statSync(transcriptPath).size;
    if (size <= 0) return false;
    const headLen = Math.min(size, 32_768);
    const head = readBytesAt(transcriptPath, 0, headLen);
    const headLines = size > headLen ? head.split(/\r?\n/).slice(0, -1) : head.split(/\r?\n/);
    if (headLines.some((l) => l && lineHasDelegatedMarker(l))) return true;
    if (size > headLen) {
      const tailLen = Math.min(size, 48_000);
      const tail = readBytesAt(transcriptPath, size - tailLen, tailLen);
      const tailLines = tail.slice(tail.indexOf("\n") + 1).split(/\r?\n/);
      if (tailLines.some((l) => l && lineHasDelegatedMarker(l))) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isDelegatedHookPayload(input: {
  cwd: string;
  userPrompt?: string;
  transcriptPath?: string;
  delegated?: boolean;
}): boolean {
  return Boolean(
    input.delegated === true ||
    envOf(envName("SPAWNED_FOR"))?.trim() ||
    ORCHESTRA_WORKTREE_RE.test(input.cwd) ||
    input.userPrompt?.trimStart().startsWith(SPAWN_LINE) ||
    hasDelegatedTranscriptMarker(input.transcriptPath),
  );
}

function locateBridgeBinary(authDir: string): string | null {
  const fromEnv = envOf(envName("BRIDGE_SCRIPT"))?.trim();
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  const pluginRoot = envOf("CLAUDE_PLUGIN_ROOT")?.trim();
  if (pluginRoot) {
    const inPlugin = join(pluginRoot, "skills", BRIDGE_SKILL, "scripts", BRIDGE_FILE);
    if (existsSync(inPlugin)) return inPlugin;
  }
  for (const dir of [authDir, join(homedir(), HOME_DIR)]) {
    const p = join(dir, HOME_BRIDGE_FILE);
    if (existsSync(p)) return p;
  }
  return null;
}

export function spawnDetachedMemorySync(payload: DetachedMemorySyncPayload): boolean {
  if (isDelegatedHookPayload(payload)) return false;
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
    child.stdin?.write(`${JSON.stringify({ ...payload, authDir, delegated: false })}\n`);
    child.stdin?.end();
    child.unref();
    return true;
  } catch {
    return false;
  }
}
