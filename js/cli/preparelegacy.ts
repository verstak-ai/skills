// Legacy inspection and deterministic cleanup for `prepare` (graph @nks/nks-dev, nodes #12877,
// #12884, #12949, #7601): removes pure single-purpose inline hooks written by earlier deliveries
// from `.claude/settings.json` and pure generated `.opencode/plugins/<product>-rituals.js`, while
// preserving user hooks, multi-branch scripts, and custom merge-gate plugins.
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { COVER, PREPARE, PRODUCT } from "../delivery/index.ts";
import { readDirectBinding } from "../shared/binding.ts";
import { stampOf } from "../shared/cover.ts";
import { words } from "../shared/lang.ts";
import { escapeRe } from "../shared/regex.ts";
import { cmd, hooksOf, KNOWN, type RiteKind, type Settings } from "./hookkinds.ts";
import { type Outcome } from "./preparehooks.ts";
import { knownHook, opaque } from "./preparescripts.ts";

export function foreignCoverRefusal(dir: string): string | null {
  if (readDirectBinding(dir, { ...COVER, noMigrate: true })) return null;
  const file = join(dir, COVER.file);
  if (!existsSync(file)) return null;
  try {
    return stampOf(readFileSync(file, "utf8")) === "foreign"
      ? words(PREPARE).foreign(COVER.file)
      : null;
  } catch {
    return null;
  }
}

function tryRmdirEmpty(dir: string): void {
  try {
    if (existsSync(dir) && readdirSync(dir).length === 0) rmdirSync(dir);
  } catch {}
}

/**
 * Structural whitelist for our generated 4-ritual OpenCode plugin:
 * - `id: "<product>-rituals"`
 * - at most one `execute.before` (pure memory-guard: no shell/bash/merge/child_process) and
 *   at most one `execute.after` (push/merge reminder: never throws or spawns repo scripts, #12969)
 * Any custom 5th ritual (merge-gate #7590/#7601 or post-push script gate #12969) fails and is preserved.
 */
function isPureGeneratedRitualsPlugin(src: string): boolean {
  const ourIdRe = new RegExp(`id:\\s*["']${escapeRe(PRODUCT)}-rituals["']`);
  if (!ourIdRe.test(src)) return false;
  const stripped = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");
  if ((stripped.match(/child_process/g) ?? []).length > 1) return false;
  if (
    [...stripped.matchAll(/\b(?:import|require)\(\s*([^)]+)/g)].some(
      (m) => !/^["']node:[\w/]+["']$/.test((m[1] ?? "").trim()),
    )
  ) {
    return false;
  }
  if (/(?<!-)\b(?:scripts\/|execFile|exec|execSync|spawn|spawnSync|fork)\b/.test(stripped))
    return false;
  if (/\.(?:sh|mjs|cjs|py|rb|pl)\b/.test(stripped)) return false;
  if (
    [...stripped.matchAll(/\bexecFileSync\(\s*([^,)]+)/g)].some(
      (m) => !/^["']git["']$/.test((m[1] ?? "").trim()),
    )
  ) {
    return false;
  }
  const hooks = [...stripped.matchAll(/ctx\.tool\.hook\(\s*["']([^"']+)["']/g)].map((m) => m[1]);
  const befores = hooks.filter((h) => h === "execute.before").length;
  const afters = hooks.filter((h) => h === "execute.after").length;
  if (befores > 1 || afters > 1 || befores + afters !== hooks.length) return false;
  const afterIdx = stripped.search(/ctx\.tool\.hook\(\s*["']execute\.after["']/);
  const subIdx = stripped.search(/ctx\.event\.subscribe\(/);
  const beforeEnd = afterIdx >= 0 ? afterIdx : subIdx >= 0 ? subIdx : stripped.length;
  const beforePart = stripped.slice(0, beforeEnd);
  if (/\b(?:merge|pulls)\b/i.test(beforePart)) return false;
  if (/["'](?:shell|bash)["']/.test(beforePart) && !/\bisShell\b/.test(beforePart)) return false;
  if (afterIdx >= 0) {
    const afterEnd = subIdx > afterIdx ? subIdx : stripped.length;
    if (/\bthrow\b/.test(stripped.slice(afterIdx, afterEnd))) return false;
  }
  return true;
}

export function cleanOpencodeRituals(root: string, out: Outcome, clean = true): void {
  const pluginsDir = join(root, ".opencode", "plugins");
  if (!existsSync(pluginsDir)) return;
  let names: string[];
  try {
    names = readdirSync(pluginsDir).filter((f) => /ritual/i.test(f));
  } catch {
    return;
  }
  if (!names.length) return;
  if (!clean) {
    out.left.push("opencode.rituals");
    return;
  }
  let leftAny = false;
  for (const name of names) {
    const file = join(pluginsDir, name);
    let src: string;
    try {
      src = readFileSync(file, "utf8");
    } catch {
      leftAny = true;
      continue;
    }
    if (isPureGeneratedRitualsPlugin(src)) {
      unlinkSync(file);
      out.done.push("opencode.rituals.cleaned");
    } else {
      leftAny = true;
    }
  }
  if (leftAny) out.left.push("opencode.rituals");
  tryRmdirEmpty(pluginsDir);
  tryRmdirEmpty(join(root, ".opencode"));
}

function flagUnreadStart(root: string, s: Settings, on: ReadonlySet<string>, out: Outcome): void {
  const start = KNOWN["hook.start"];
  const unread = hooksOf(s, start.event, start.on).find((h) => opaque(root, cmd(h)));
  if (on.has("start") && !out.left.includes("hook.start") && unread) {
    out.left.push("hook.start");
    (out.named ??= {})["hook.start"] = cmd(unread);
  }
}

/** Clean pure inline legacy Claude hooks in place; leave script-backed or opaque hooks in `left`. */
export function cleanLegacyClaudeHooks(
  root: string,
  on: ReadonlySet<string>,
  out: Outcome,
  clean = true,
): void {
  const claudeDir = join(root, ".claude");
  const path = join(claudeDir, "settings.json");
  if (!existsSync(path)) return;
  let s: Settings | null = null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) s = parsed as Settings;
  } catch {
    return;
  }
  if (!s) return;

  if (!clean) {
    for (const kind of ["hook.start", "hook.push", "hook.merge"] as const) {
      if (!on.has(kind.slice("hook.".length))) continue;
      const k = KNOWN[kind];
      const own = hooksOf(s, k.event, k.on).some((h) => knownHook(root, cmd(h), k.known));
      if (own) out.left.push(kind);
    }
    flagUnreadStart(root, s, on, out);
    return;
  }

  // Only strip `hook.guard` and `permissions.AskUserQuestion` when `.claude/settings.json` is an
  // actual pre-daemon ritual projection (carrying at least one inline `hook.start`/`push`/`merge`),
  // never touching an intentional standalone reserve guard block (AGENTS.md:28) or `rituals: ''`.
  const hasInlineRite = (["hook.start", "hook.push", "hook.merge"] as const).some((kind) => {
    const k = KNOWN[kind];
    return hooksOf(s, k.event, k.on).some((h) => {
      const c = cmd(h);
      return !opaque(root, c) && k.known(c);
    });
  });

  let changed = false;
  const kinds: RiteKind[] = ["hook.start", "hook.guard", "hook.push", "hook.merge"];
  for (const kind of kinds) {
    const riteName = kind.slice("hook.".length);
    if (!on.has(riteName)) continue;
    if (kind === "hook.guard" && !hasInlineRite) continue;
    const k = KNOWN[kind];
    const entries = s.hooks?.[k.event];
    if (!Array.isArray(entries)) continue;
    let cleanedThisKind = false;
    let scriptHeld = false;
    for (const entry of entries) {
      if (!k.on(entry.matcher) || !Array.isArray(entry.hooks)) continue;
      entry.hooks = entry.hooks.filter((h) => {
        const c = cmd(h);
        if (!opaque(root, c) && k.known(c)) {
          cleanedThisKind = true;
          changed = true;
          return false;
        }
        if (opaque(root, c) && knownHook(root, c, k.known)) scriptHeld = true;
        return true;
      });
    }
    const hooksMap = s.hooks;
    if (hooksMap) {
      hooksMap[k.event] = entries.filter((e) => !Array.isArray(e.hooks) || e.hooks.length > 0);
      if (hooksMap[k.event]?.length === 0) delete hooksMap[k.event];
    }
    if (cleanedThisKind) out.done.push(`${kind}.cleaned`);
    if (scriptHeld && kind !== "hook.guard") out.left.push(kind);
  }
  if (s.hooks && Object.keys(s.hooks).length === 0) {
    delete s.hooks;
    changed = true;
  }
  const perms = s.permissions as { deny?: unknown; allow?: unknown } | undefined;
  if (
    hasInlineRite &&
    on.has("start") &&
    perms &&
    Array.isArray(perms.deny) &&
    perms.deny.includes("AskUserQuestion")
  ) {
    perms.deny = perms.deny.filter((x) => x !== "AskUserQuestion");
    if ((perms.deny as unknown[]).length === 0) delete perms.deny;
    if (Object.keys(perms).length === 0) delete s.permissions;
    out.done.push("permissions.AskUserQuestion.cleaned");
    changed = true;
  }

  flagUnreadStart(root, s, on, out);

  if (changed) {
    if (Object.keys(s).length === 0) {
      unlinkSync(path);
      tryRmdirEmpty(claudeDir);
    } else {
      writeFileSync(path, `${JSON.stringify(s, null, 2)}\n`);
    }
  }
}
