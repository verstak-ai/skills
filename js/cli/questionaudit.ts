// Plugin-level questionnaire guard auditor for attached workspaces (#10397, #11719, #12883):
// verifies that the Claude Code plugin manifest and the OpenCode plugin exclude blocking
// questionnaire tools whenever a workspace is attached via COVER.bindingFile, without requiring
// repo-local .claude/settings.json, .opencode/opencode.json, or AGENTS.md boilerplate.
import { copyFileSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { SELF } from "../bridge/raise.ts";
import { envName, PLUGIN_COPY_FILE, PLUGIN_FILE, QUESTIONS } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { ritualCover } from "../shared/ritualcover.ts";
import { PLUGIN_KEY_RE } from "./installnames.ts";
import { object } from "./preparequestions.ts";
import { probeScope } from "./ritualprobe.ts";
import type { Verdict } from "./rituals.ts";

function json(path: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(readFileSync(path, "utf8"));
    return object(v) ? v : null;
  } catch {
    return null;
  }
}

function installed(root: string): string | null {
  const reg = json(join(homedir(), ".claude", "plugins", "installed_plugins.json"))?.plugins;
  if (!object(reg)) return null;
  const canonical = (p: string): string => {
    try {
      return realpathSync(p);
    } catch {
      return p;
    }
  };
  const candidates: { path: string; rank: number }[] = [];
  for (const [key, installs] of Object.entries(reg))
    if (PLUGIN_KEY_RE.test(key) && Array.isArray(installs))
      for (const i of installs) {
        if (!object(i) || typeof i.installPath !== "string") continue;
        const rank =
          i.scope === "user"
            ? 1
            : (i.scope === "project" || i.scope === "local") &&
                typeof i.projectPath === "string" &&
                canonical(i.projectPath) === canonical(root)
              ? 2
              : 0;
        const path = join(i.installPath, "hooks/hooks.json");
        if (rank && existsSync(path)) candidates.push({ path, rank });
      }
  return candidates.sort((a, b) => b.rank - a.rank)[0]?.path ?? null;
}

function manifest(root: string): string | null {
  if (process.env.CLAUDE_PLUGIN_ROOT)
    return join(process.env.CLAUDE_PLUGIN_ROOT, "hooks/hooks.json");
  const reg = installed(root);
  if (reg) return reg;
  for (let dir = dirname(SELF); ;) {
    const path = join(dir, "hooks/hooks.json");
    if (existsSync(path)) return path;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

export async function auditQuestions(root: string): Promise<Verdict[]> {
  if (!ritualCover(root)) return [];
  const W = words(QUESTIONS);
  const rows: Verdict[] = [];
  const row = (layer: string, file: string, pass: boolean, error: string): void => {
    rows.push({
      layer,
      basis: W.pluginBasis(),
      file,
      hole: !pass,
      ...(pass ? {} : { error }),
    });
  };
  const path = manifest(root);
  const hooks = path ? json(path)?.hooks : null;
  const entries = object(hooks) ? hooks.PreToolUse : null;
  const hook =
    Array.isArray(entries) &&
    entries.some(
      (e) =>
        object(e) &&
        e.matcher === "AskUserQuestion" &&
        Array.isArray(e.hooks) &&
        e.hooks.some(
          (h) =>
            object(h) &&
            typeof h.command === "string" &&
            (/rituals\.mjs/.test(h.command) || /permissionDecision:'deny'/.test(h.command)),
        ),
    );
  row("question.plugin", path ?? W.claudeFile(), hook, W.claudePlugin());
  const file = [
    process.env.OPENCODE_CONFIG_DIR &&
      join(process.env.OPENCODE_CONFIG_DIR, "plugins", PLUGIN_COPY_FILE),
    join(dirname(SELF), PLUGIN_FILE),
    join(homedir(), ".config/opencode/plugins", PLUGIN_COPY_FILE),
  ].find((p): p is string => !!p && existsSync(p));
  let pass = false;
  let error = W.opencodeMissing();
  if (file) {
    const foreign = mkdtempSync(join(tmpdir(), "question-audit-"));
    const keys = ["HOME", envName("BRIDGE_AUTH_DIR"), envName("BRIDGE_PATH"), envName("ROOT_SEAT")];
    const before = keys.map((k) => process.env[k]);
    try {
      for (const [i, value] of [foreign, foreign, join(foreign, "absent.mjs"), "0"].entries()) {
        const key = keys[i];
        if (key) process.env[key] = value;
      }
      const isolatedPlugin = join(foreign, PLUGIN_FILE);
      copyFileSync(file, isolatedPlugin);
      const q = (await probeScope(isolatedPlugin, root, foreign)).questions;
      pass = q.removed && q.denied && q.caseAllowed;
      error = W.opencodeGuard();
    } catch (e) {
      error = String(e);
    } finally {
      keys.forEach((k, i) => {
        if (before[i] === undefined) delete process.env[k];
        else process.env[k] = before[i];
      });
      rmSync(foreign, { recursive: true, force: true });
    }
  }
  row("question.plugin", file ?? W.opencodeFile(), pass, error);
  return rows;
}
