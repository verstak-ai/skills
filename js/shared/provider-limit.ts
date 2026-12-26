// OpenCode's SessionStructuredError has no reset clock (#15091). A bounded pause,
// shared across plugin processes and the launcher, never extended by a replayed pulse.
import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { inviteMine, obj, str } from "./room-fields.ts";
import { seamRunDir } from "./seam-path.ts";

export const RATE_LIMIT = "provider.rate-limit";
export const LIMIT_MS = 5 * 60_000;
const prefix = "opencode-limit-";
const marker = (dir: string, model: string) =>
  join(seamRunDir(dir), prefix + createHash("sha256").update(model).digest("hex"));

/** A partial read cannot certify the absence of a pause (#15101). */
export function modelPauses(dir: string, now: number) {
  const root = seamRunDir(dir);
  const paused = [];
  for (const name of readdirSync(root)) {
    if (!name.startsWith(prefix)) continue;
    const modelHash = name.slice(prefix.length);
    if (!/^[a-f0-9]{64}$/.test(modelHash)) continue;
    const file = lstatSync(join(root, name));
    const at = Math.floor(file.mtimeMs);
    if (!file.isFile() || at > now) throw new Error("invalid_pause");
    const validUntil = at + LIMIT_MS;
    if (validUntil > now) paused.push({ harness: "opencode", modelHash, validUntil });
  }
  return paused;
}

export function pauseModel(dir: string, model: string): number {
  const now = Date.now();
  if (model)
    try {
      mkdirSync(seamRunDir(dir), { recursive: true, mode: 0o700 });
      writeFileSync(marker(dir, model), "", { mode: 0o600 });
      return Math.floor(statSync(marker(dir, model)).mtimeMs) + LIMIT_MS;
    } catch {
      // The failed session still pauses on a read-only home.
    }
  return now + LIMIT_MS;
}

export function recoveredModel(dir: string, model: string, until: number): void {
  if (!model || limitedUntil(dir, "opencode", model) !== until) return;
  try {
    unlinkSync(marker(dir, model));
  } catch {
    /* expires by itself */
  }
}

export function providerInvite(frame: unknown) {
  const f = obj(frame);
  if (f.event_kind !== "room.invite" || !inviteMine(f)) return null;
  const room = obj(f.room);
  const call = {
    realm: str(f.realm) || str(room.realm),
    room: str(room.id),
    invite: Number(obj(f.line).entry_id ?? f.entry_id),
  };
  return call.realm && call.room && Number.isSafeInteger(call.invite) && call.invite > 0
    ? call
    : null;
}

export function limitedUntil(dir: string, harness: unknown, model: unknown): number {
  if (harness !== "opencode" || typeof model !== "string" || !model) return 0;
  try {
    const at = Math.floor(statSync(marker(dir, model)).mtimeMs);
    const now = Date.now();
    return at <= now && now < at + LIMIT_MS ? at + LIMIT_MS : 0;
  } catch {
    return 0;
  }
}
