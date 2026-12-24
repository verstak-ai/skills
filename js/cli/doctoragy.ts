// doctor's Antigravity surface (graph @nks/nks-dev, nodes #11593, #11537): the bridge entry in
// the agy MCP config, the delivery plugin's hooks (fail-open events running hook.mjs beside
// them), the skills. No agy home — not installed, which is no failure.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { AGY, type AgyWords, HOME_BRIDGE_FILE } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { BRIDGE_FILE_RE } from "./installnames.ts";
import { todo } from "./subwords.ts";

type Out = (s: string) => void;
const aw = (): AgyWords => words(AGY);

const HOOK_EVENTS = ["SessionStart", "PreToolUse", "PreInvocation", "PostInvocation", "Stop"];
const HOOK_RE = /\bhook\.mjs\b/;

export const agyHome = (): string => join(homedir(), ".gemini", "config");

function entryReport(out: Out, file: string): void {
  if (!existsSync(file)) return out(`${todo()} ${aw().noConfig(file)}`);
  try {
    const cfg = JSON.parse(readFileSync(file, "utf8")) as {
      mcpServers?: Record<string, { command?: string; args?: string[] }>;
    };
    const hits = Object.entries(cfg.mcpServers ?? {}).filter(([, v]) =>
      (v.args ?? []).some((a) => BRIDGE_FILE_RE.test(a) || a.endsWith(HOME_BRIDGE_FILE)),
    );
    if (!hits.length) return out(`${todo()} ${aw().noEntry(file)}`);
    for (const [name, v] of hits)
      out(aw().entry(name, file, v.command ?? "", (v.args ?? []).join(" ")));
  } catch {
    out(aw().unreadable(file));
  }
}

/** hooks.json files under the agy home, a few levels down (the plugin's directory is the agy's). */
export function hookFiles(dir: string, depth = 3): string[] {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  const found: string[] = [];
  for (const n of names) {
    const p = join(dir, n);
    if (n === "hooks.json") found.push(p);
    else if (depth > 0 && n !== "skills" && isDir(p)) found.push(...hookFiles(p, depth - 1));
  }
  return found;
}
const isDir = (p: string): boolean => {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
};

/** Events of one hooks file that run the delivery hook; [] — not ours. */
export function ourEvents(file: string): string[] {
  try {
    const groups = Object.values(JSON.parse(readFileSync(file, "utf8")) as object);
    const events = new Set<string>();
    const hasHook = (item: unknown): boolean => {
      if (!item || typeof item !== "object") return false;
      const obj = item as { command?: unknown; hooks?: unknown };
      if (HOOK_RE.test(String(obj.command ?? ""))) return true;
      return (
        Array.isArray(obj.hooks) && obj.hooks.some((h) => HOOK_RE.test(String(h?.command ?? "")))
      );
    };
    for (const g of groups)
      for (const ev of HOOK_EVENTS) {
        const list = (g as Record<string, unknown>)?.[ev];
        if (Array.isArray(list) && list.some(hasHook)) events.add(ev);
      }
    return [...events];
  } catch {
    return [];
  }
}

function hooksReport(out: Out, home: string): void {
  const ours = hookFiles(home)
    .map((f) => [f, ourEvents(f)] as const)
    .filter(([, ev]) => ev.length);
  if (!ours.length) return out(`${todo()} ${aw().noHooks(home)}`);
  for (const [f, ev] of ours)
    out(aw().hooks(f, ev.join(", "), existsSync(join(dirname(f), "hook.mjs"))));
}

function skillsLine(out: Out, home: string): void {
  const dir = join(home, "skills");
  let n = 0;
  try {
    n = readdirSync(dir).filter((s) => existsSync(join(dir, s, "SKILL.md"))).length;
  } catch {}
  out(n ? aw().skills(dir, n) : aw().noSkills(dir));
}

export function agyReport(out: Out): void {
  const home = agyHome();
  if (!existsSync(home)) return out(aw().none(home));
  entryReport(out, join(home, "mcp_config.json"));
  hooksReport(out, home);
  skillsLine(out, home);
}
