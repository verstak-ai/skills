import { readFileSync } from "node:fs";
import { join } from "node:path";

import { COVER } from "../delivery/patterns/cover.ts";
import { envName } from "../delivery/product.ts";
import { findBindingUpwardOnly, type ResolvedBinding } from "./binding-read.ts";
import { envOf } from "./scope.ts";

const OFF = new Set(["0", "false", "off", "no", "none"]);
const ON = new Set(["1", "true", "on", "yes", "oracle", "mediator", "oracle,case"]);
const GROUPS = new Set(["graph", "case", "settings", "oracle", "collab", "secretary"]);

export function parseSwitchValue(raw: string | boolean | undefined): string | null | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw === "boolean") return raw ? "oracle,case" : null;
  const c = raw.trim().toLowerCase();
  if (!c) return undefined;
  if (OFF.has(c)) return null;
  if (c === "command" || c === "graph,collab") return "graph,collab";
  if (c === "collab" || c === "secretary") return "oracle,collab";
  if (c === "oracle-only" || c === "pure-oracle") return "oracle";
  if (ON.has(c)) return "oracle,case";
  const parts = c
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length && parts.every((p) => GROUPS.has(p))
    ? [...new Set(parts)].join(",")
    : undefined;
}

export function isCommandBinding(b: ResolvedBinding | null): boolean {
  if (b?.source !== "file") return false;
  try {
    const y = readFileSync(join(b.dir, COVER.bindingFile), "utf8");
    if (/^\s*role_tier:\s*["']?command\b/im.test(y)) return true;
    const m = /^(?:command_roles):\s*(?:\[([^\]]*)\]|\n((?:[ \t]+-[^\n]*\n?)*))/m.exec(y);
    const r = b.data.agent_role?.replace(/^#/, "");
    return (
      !!r && (m?.[1] ?? m?.[2] ?? "").split(/[\s,[\]"']+/).some((s) => s.replace(/^#/, "") === r)
    );
  } catch {
    return false;
  }
}

export function envHookCapabilities(dir: string, authDir?: string): string | undefined {
  const cap = envOf(envName("BRIDGE_CAPABILITIES"))?.trim();
  if (cap) return cap;
  const raw = envOf(envName("DEV_ORACLE"))?.trim();
  if (!raw) return undefined;
  const val = parseSwitchValue(raw);
  if (val === null) return "raw";
  if (!val || raw.includes(",") || /^(oracle-only|pure-oracle)$/i.test(raw)) return val;
  return isCommandBinding(findBindingUpwardOnly(dir, COVER, authDir)) ? "graph,collab" : val;
}
