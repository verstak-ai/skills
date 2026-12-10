// Read-only legacy inspection for `prepare` (graph @nks/nks-dev, nodes #12877, #12884):
// detects foreign covers and leftover repo-local hook files without mutating repository settings.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { COVER, PREPARE } from "../delivery/index.ts";
import { readDirectBinding } from "../shared/binding.ts";
import { stampOf } from "../shared/cover.ts";
import { words } from "../shared/lang.ts";
import { ownRitualsPlugin } from "../shared/ritualcover.ts";
import { cmd, hooksOf, KNOWN, knownOf, type RiteKind, type Settings } from "./hookkinds.ts";
import { type Outcome } from "./preparehooks.ts";
import { opaque } from "./preparescripts.ts";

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

export function checkOpencode(root: string, out: Outcome): void {
  if (ownRitualsPlugin(root)) out.left.push("opencode.rituals");
}

/** Read-only inspection of legacy repo-local Claude hooks so migration knows to remove duplicates. */
export function reportLegacyClaudeHooks(root: string, on: ReadonlySet<string>, out: Outcome): void {
  const path = join(root, ".claude", "settings.json");
  if (!existsSync(path)) return;
  let s: Settings | null = null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) s = parsed as Settings;
  } catch {
    return;
  }
  if (!s) return;
  const carried: RiteKind[] = ["hook.start", "hook.push", "hook.merge"];
  for (const kind of carried) {
    if (on.has(kind.slice("hook.".length)) && knownOf(root, s, kind).length) out.left.push(kind);
  }
  const start = KNOWN["hook.start"];
  const unread = hooksOf(s, start.event, start.on).find((h) => opaque(root, cmd(h)));
  if (on.has("start") && !out.left.includes("hook.start") && unread) {
    out.left.push("hook.start");
    (out.named ??= {})["hook.start"] = cmd(unread);
  }
}
