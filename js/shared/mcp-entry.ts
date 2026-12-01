// Doctor reports possible matches; the runtime removes only a proven delivery path.
import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";

import {
  BRIDGE_FILE,
  BRIDGE_NAME,
  BRIDGE_SKILL,
  LANGS,
  PRODUCT,
  SERVER_URLS,
} from "../delivery/index.ts";
import { homeBridgePath } from "./home.ts";
import { escapeRe } from "./regex.ts";

const bridgePart = new RegExp(
  `(^|[\\\\/])${escapeRe(PRODUCT)}[^\\\\/]*\\.mjs$|${escapeRe(BRIDGE_NAME)}`,
);
const normalize = (url: string): string => url.replace(/\/+$/, "");

function commandParts(v: unknown): string[] {
  const e = (v ?? {}) as { command?: string | string[]; args?: string[] };
  return [
    ...(Array.isArray(e.command) ? e.command : e.command ? [e.command] : []),
    ...(Array.isArray(e.args) ? e.args : []),
  ].map(String);
}

export function looksLikeBridge(v: unknown): string {
  return commandParts(v).find((p) => bridgePart.test(p)) ?? "";
}

export function isDeliveryBridge(v: unknown, loaded: string | null, cwd: string): boolean {
  const suffix = `/skills/${BRIDGE_SKILL}/scripts/${BRIDGE_FILE}`;
  const entryCwd = (v as { cwd?: unknown } | null)?.cwd;
  const base =
    typeof entryCwd === "string" && entryCwd
      ? resolve(cwd, entryCwd.startsWith("~/") ? join(homedir(), entryCwd.slice(2)) : entryCwd)
      : null;
  return commandParts(v).some((part) => {
    const expanded = part.startsWith("~/") ? join(homedir(), part.slice(2)) : part;
    if (!isAbsolute(expanded) && !base) return false;
    const path = resolve(base ?? cwd, expanded);
    return (
      (loaded !== null && path === resolve(loaded)) ||
      path === resolve(homeBridgePath()) ||
      path.replaceAll("\\", "/").endsWith(suffix)
    );
  });
}

export function mcpEntryKind(v: unknown, server?: string | null): "bridge" | "http" | null {
  const e = (v ?? {}) as { type?: string; url?: unknown };
  if (e.type !== "remote" && looksLikeBridge(v)) return "bridge";
  if (e.type === "local" || typeof e.url !== "string") return null;
  const urls = server ? [server] : LANGS.map((l) => SERVER_URLS[l]);
  return urls.some((url) => normalize(url) === normalize(e.url as string)) ? "http" : null;
}
