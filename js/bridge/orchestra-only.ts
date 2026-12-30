// A one-shot case/invite selector never rewrites a complete demands snapshot (#8202).
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { inheritAuto } from "./orchestra-auto-inherit.ts";
import { bindParents } from "./orchestra-bb-parents.ts";
import { readDemands } from "./orchestra-demands.ts";
import type { OrchestraAnswer } from "./orchestra-door.ts";
import { readLaunchers } from "./orchestra-launchers.ts";
import { bindLegacyRuns } from "./orchestra-legacy-runs.ts";
import { publicHomes } from "./orchestra-names.ts";
import { type DefaultScope, OUTSIDE_DEFAULT, outsideDefault } from "./orchestra-pass.ts";
import { raiseRows } from "./orchestra-raise.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import { accountOfLaunchers, caseRefuser, refuseCall } from "./orchestra-refuse.ts";
import { roleRefusal } from "./orchestra-role.ts";
import { readRuns, runKey } from "./orchestra-runs.ts";
import { realmShort } from "./orchestra-tact.ts";
import { takeCall } from "./orchestra-take.ts";

export interface OnlyInvite {
  room: string;
  invite: number;
}
export function parseOnly(value: unknown): OnlyInvite | null {
  if (typeof value !== "string") return null;
  const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(value);
  if (match && !Number.isSafeInteger(Number(match[1]))) return null;
  if (!match || !Number.isSafeInteger(Number(match[2]))) return null;
  return { room: match[1].toLowerCase(), invite: Number(match[2]) };
}
export function selectInvite(
  rows: Record<string, unknown>[],
  only: OnlyInvite,
): Record<string, unknown> | { code: string } {
  const matches = rows.filter(
    (r) => String(r.room).toLowerCase() === only.room && r.invite === only.invite,
  );
  return matches.length === 1
    ? matches[0]
    : { code: matches.length ? "only_invite_ambiguous" : "only_invite_missing" };
}
export async function selectedStep(
  authDir: string,
  base: string,
  token: string | null,
  mcp: string,
  realms: string[],
  boundary: string[],
  only: OnlyInvite,
  scope: DefaultScope,
  gone?: { gone: boolean },
  seats: SeatHolder[] = [],
): Promise<OrchestraAnswer> {
  const snapshot = await readDemands(base, token, realms, boundary, gone);
  if (!snapshot.complete || !token) return { ok: false, said: "only_snapshot_incomplete" };
  const row = selectInvite(snapshot.start, only);
  if ("code" in row) return { ok: false, said: String(row.code) };
  if (outsideDefault(row, scope)) return { ok: false, said: OUTSIDE_DEFAULT };
  const short = realmShort(base, token);
  const legacy = await bindLegacyRuns(authDir, base, token, short, [String(row.realm)], gone);
  const runs = readRuns(authDir);
  const key = runKey(String(row.realm), String(row.room), Number(row.invite));
  if (runs[key]) return { ok: false, said: "only_invite_already_run" };
  if (legacy.holds(row)) return { ok: false, said: words(ORCHESTRA).legacyHeld() };
  const roleWhy = await roleRefusal(base, token, row, Object.values(runs));
  if (roleWhy) return { ok: false, said: roleWhy };
  const ls = await publicHomes(await readLaunchers(mcp, token), short);
  await inheritAuto(authDir, mcp, token, ls);
  bindParents(authDir, [row], runs, seats, []);
  // Only this row reaches raising; no folding, stop, expiry, cleanup, or cursor writes.
  const said = await raiseRows(
    authDir,
    [row],
    ls,
    runs,
    short,
    async () => null,
    scope,
    gone,
    takeCall(base, token),
    caseRefuser(accountOfLaunchers(ls), refuseCall(base, token), authDir, base),
  );
  const launched = readRuns(authDir)[key];
  return {
    ok: launched?.state === "launched" || launched?.state === "raised",
    said: said.join("; ") || "only_not_raised_by_default",
  };
}
