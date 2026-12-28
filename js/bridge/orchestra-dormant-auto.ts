// Unfinished-turn auto-continuation and local due-alarm state for dormant runs (#15067).
import { caseRealm } from "../delivery/case-label.ts";
import { ORCHESTRA_AUTO } from "../delivery/words/orchestra-auto.ts";
import { caseSay } from "../shared/api/cases.ts";
import { channelTokenOf } from "../shared/api/channel.ts";
import { words } from "../shared/lang.ts";
import { positiveSeq, seatFields } from "../shared/public-address.ts";
import { hasLiveDoor, sendWakeToSeat } from "./door-wake.ts";
import type { HoldRecord } from "./holdrecord.ts";
import { operationKey } from "./operation-key.ts";
import { seatLives } from "./orchestra-bb-idle.ts";
import { type CaseEntry, readCaseHistory, readCaseStatus } from "./orchestra-case-read.ts";
import {
  otherCases,
  pageConsumed,
  readErrorWhy,
  rejudgeDormantShare,
} from "./orchestra-dormant-share.ts";
import { caseLed } from "./orchestra-dsh-cases.ts";
import { holdOf } from "./orchestra-hold-end.ts";
import { refuseCall } from "./orchestra-refuse-post.ts";
import { runBriefMode } from "./orchestra-run-mode.ts";
import type { Run } from "./orchestra-run-types.ts";
import { readRuns } from "./orchestra-runs.ts";
import { runIdentity } from "./orchestra-runs-delta.ts";
import {
  MAX_UNFINISHED_RETRIES,
  type Wake,
  wakeBrief,
  wakeName,
  wakeOf,
} from "./orchestra-wake-word.ts";

/** Reconciles previously armed (undelivered) due alarms with current open partial lines:
 * keeps all still-open undelivered elapsed alarms plus all future alarms in chronological order,
 * without reviving already-delivered alarms (#15067). */
function collectDues(
  prev: Run["dormant"],
  openByKey: ReadonlyMap<string, CaseEntry>,
  now: number,
): { due_at?: string; due_key?: string; due_more?: { at: string; key: string }[] } {
  const byKey = new Map<string, number>();
  for (const [key, e] of openByKey) {
    if (!e.due) continue;
    const at = Date.parse(e.due);
    if (Number.isFinite(at) && at > now) byKey.set(key, at);
  }
  const prevDues = [
    ...(prev?.due_at && prev?.due_key ? [{ at: prev.due_at, key: prev.due_key }] : []),
    ...(prev?.due_more ?? []),
  ];
  for (const item of prevDues) {
    if (byKey.has(item.key)) continue;
    const e = openByKey.get(item.key);
    if (!e?.due) continue;
    const at = Date.parse(e.due);
    if (Number.isFinite(at) && at <= now) byKey.set(item.key, at);
  }
  const sorted = [...byKey.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([key, at]) => ({ at: new Date(at).toISOString(), key }));
  if (!sorted.length) return {};
  return {
    due_at: sorted[0].at,
    due_key: sorted[0].key,
    ...(sorted.length > 1 ? { due_more: sorted.slice(1) } : {}),
  };
}

export function refreshAutoExpectations(r: Run, entries: CaseEntry[], now = Date.now()): void {
  const d = r.dormant;
  if (!d) return;
  const seats = [...new Set([...(d.seats ?? []), ...(r.standing_id ? [r.standing_id] : [])])];
  if (!seats.length) return;
  const own = new Set(seats);
  const asks: Record<string, string> = { ...(d.asks ?? {}) };
  for (const e of entries)
    if (e.kind === "ask" && e.author_standing_id && own.has(e.author_standing_id))
      asks[e.n] = e.author_standing_id;
  const fresh = dormantAutoFields(r, entries, seats, now);
  const { unfinished: _u, due_at: _da, due_key: _dk, due_more: _dm, ...rest } = d;
  r.dormant = {
    ...rest,
    asks,
    ...(fresh.unfinished ? { unfinished: fresh.unfinished } : {}),
    ...(fresh.due_at
      ? { due_at: fresh.due_at, ...(fresh.due_key ? { due_key: fresh.due_key } : {}) }
      : {}),
    ...(fresh.due_more?.length ? { due_more: fresh.due_more } : {}),
  };
}

export async function rejudgeUnfinished(p: {
  authDir: string;
  base: string;
  token: string;
  key: string;
  r: Run;
  entries: CaseEntry[];
  cursor: number;
  prevCursor: number;
  gone?: { gone: boolean };
  now?: number;
}): Promise<{ stop: boolean; line?: string }> {
  const hasAuto = !!(p.r.dormant?.unfinished || p.r.dormant?.due_at);
  if (!hasAuto || p.cursor <= p.prevCursor || !pageConsumed(p.entries, p.cursor))
    return { stop: false };
  try {
    if (!caseLed(p.r) && !otherCases(p.r) && !seatLives(p.r)) {
      const share = await rejudgeDormantShare(p.authDir, p.base, p.token, p.key, p.r, p.gone);
      if (share === "ended") return { stop: true, line: p.r.why ?? "" };
      if (share === "superseded") return { stop: true };
    }
    const history = await readCaseHistory(p.base, p.token, p.r);
    refreshAutoExpectations(p.r, history.entries, p.now);
    return { stop: false };
  } catch (e) {
    p.r.why = readErrorWhy(e);
    return { stop: true, line: `${p.r.why} (${(e as Error).message})` };
  }
}

export function dormantAutoFields(
  r: Run,
  entries: CaseEntry[],
  seats: readonly string[],
  now = Date.now(),
): Pick<NonNullable<Run["dormant"]>, "unfinished" | "due_at" | "due_key" | "due_more"> {
  const own = new Set(seats);
  const ours = (e: CaseEntry): boolean => !!e.author_standing_id && own.has(e.author_standing_id);
  const last = new Map<string, CaseEntry>();
  for (const e of entries) if (e.kind === "progress" && e.key) last.set(e.key, e);
  const open = [...last.values()].filter((e) => ours(e) && e.verdict === "partial");
  if (!open.length) return {};

  const openByKey = new Map<string, CaseEntry>();
  for (const e of open) if (e.key) openByKey.set(e.key, e);
  const dues = collectDues(r.dormant, openByKey, now);

  const answered = new Set(entries.filter((e) => e.kind === "answer").map((e) => e.in_reply_to));
  const asked = entries.some((e) => e.kind === "ask" && ours(e) && !answered.has(e.n));
  const noChildren = !(r.children_open && r.children_open > 0);
  const unwaited =
    !asked && noChildren
      ? open.filter((e) => !e.due || !(Date.parse(e.due) > now)).at(-1)
      : undefined;

  const prev = r.dormant?.unfinished;
  const unfinished = unwaited?.key
    ? {
        key: unwaited.key,
        retries: prev?.key === unwaited.key ? prev.retries : 0,
        ...(prev?.key === unwaited.key && prev.escalated ? { escalated: true } : {}),
      }
    : undefined;

  return {
    ...(unfinished ? { unfinished } : {}),
    ...dues,
  };
}

export async function escalateUnfinished(
  authDir: string,
  base: string,
  token: string,
  r: Run,
  records?: () => HoldRecord[],
): Promise<boolean> {
  const u = r.dormant?.unfinished;
  if (!r.dormant || !u || u.escalated || u.retries < MAX_UNFINISHED_RETRIES) return false;
  if (!base || !token) return false;
  if (r.standing_id) {
    // Post-join stall signal attested by the seat's channel secret, idempotent by client_id (#15067).
    const rec = holdOf(r, records);
    const secret = rec ? channelTokenOf(rec.url) : null;
    if (!secret) return false;
    try {
      const res = await caseSay(
        base,
        r.room,
        {
          kind: "said",
          standing_secret: secret,
          from_standing: seatFields(r.standing_id),
          body: words(ORCHESTRA_AUTO).stalledSignal(u.key, MAX_UNFINISHED_RETRIES).slice(0, 600),
        },
        {
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
            "x-nks-realm": r.realm,
            "Idempotency-Key": operationKey(
              authDir,
              base,
              runIdentity(r),
              r.standing_id,
              "stalled",
              u.key,
            ),
          },
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (!res.ok) return false;
      const receipt = (await res.json()) as Record<string, unknown>;
      if (
        receipt.realm !== r.realm ||
        receipt.room_seq !== Number(r.room) ||
        receipt.kind !== "said" ||
        !positiveSeq(receipt.entry_id)
      )
        return false;
    } catch {
      return false;
    }
  } else {
    const got = await refuseCall(base, token)(r.realm, r.room, r.invite, "unfinished_turn_stalled");
    if (got.fate !== "told") return false;
  }
  r.dormant = { ...r.dormant, unfinished: { ...u, escalated: true } };
  r.why = "unfinished_turn_stalled";
  return true;
}

export function applyAutoWake(
  base: NonNullable<Run["dormant"]>,
  wake: Wake,
  wakeN: number | null,
): NonNullable<Run["dormant"]> {
  const {
    seat_words: _taken,
    due_at: _due,
    due_key: _dk,
    due_more: _dm,
    raised_auto: _ra,
    ...rest
  } = base;
  const nextUnfinished = wake.unfinished
    ? { key: wake.unfinished.key, retries: wake.unfinished.attempt }
    : rest.unfinished;
  const [promoted, ...restMore] = wake.due ? (_dm ?? []) : [];
  const nextDue = wake.due ? promoted?.at : _due;
  const nextDueKey = wake.due ? promoted?.key : _dk;
  const nextMore = wake.due ? restMore : (_dm ?? []);
  return {
    ...rest,
    ...(wakeN !== null ? { cursor: wakeN } : {}),
    ...(nextUnfinished ? { unfinished: nextUnfinished } : {}),
    ...(nextDue ? { due_at: nextDue, ...(nextDueKey ? { due_key: nextDueKey } : {}) } : {}),
    ...(nextMore.length ? { due_more: nextMore } : {}),
  };
}

export function markContinuedAuto(
  r: Run,
  sleep: NonNullable<Run["dormant"]>,
  wake: Wake,
  wakeN: number | null,
): void {
  if (wakeN !== null) r.dormant = { ...(r.dormant ?? sleep), cursor: wakeN };
  else if (wake.due || wake.unfinished) r.dormant = { ...(r.dormant ?? sleep), raised_auto: true };
}

/** Delivers a synthetic unfinished/due wake through a live seat door when OpenCode server_alive (#15067). */
export function deliverAliveWake(
  authDir: string,
  r: Run,
  sleep: NonNullable<Run["dormant"]>,
  wake: Wake,
  wakeN: number | null,
  deliver: (standingId: string, text: string) => boolean = sendWakeToSeat,
): boolean {
  if ((!wake.unfinished && !wake.due) || !r.standing_id) return false;
  const room = caseRealm(`№${r.room}`, r.realm);
  const text = wakeBrief(wake, room, runBriefMode(r, authDir));
  if (!deliver(r.standing_id, text)) return false;
  r.dormant = applyAutoWake(r.dormant ?? sleep, wake, wakeN);
  return true;
}

/** Delivers a pending synthetic due/unfinished wake once a raised OpenCode server's door connects,
 * after re-verifying case status, current share expectations, and registry row freshness (#15067). */
export async function deliverRaisedAuto(p: {
  authDir: string;
  base: string;
  token: string;
  key: string;
  r: Run;
  gone?: { gone: boolean };
  now?: number;
}): Promise<string | null> {
  const { authDir, base, token, key, r, gone, now = Date.now() } = p;
  if (
    r.state !== "raised" ||
    r.foreign_stop ||
    r.dsh ||
    r.bb ||
    r.harness !== "opencode" ||
    !r.exec ||
    !r.dormant?.raised_auto ||
    !r.standing_id ||
    !hasLiveDoor(r.standing_id)
  )
    return null;
  try {
    if ((await readCaseStatus(base, token, r)) !== "open") {
      const { raised_auto: _ra, due_at: _da, due_key: _dk, unfinished: _u, ...rest } = r.dormant;
      r.dormant = rest;
      return null;
    }
    const history = await readCaseHistory(base, token, r);
    const latest = readRuns(authDir)[key];
    if (
      gone?.gone ||
      !latest ||
      latest.state !== "raised" ||
      latest.foreign_stop ||
      r.foreign_stop ||
      runIdentity(latest) !== runIdentity(r)
    )
      return null;
    refreshAutoExpectations(r, history.entries, now);
  } catch {
    return null;
  }
  const wake = wakeOf(r, null, null, now);
  if (!wake || (!wake.due && !wake.unfinished)) {
    const { raised_auto: _ra, ...rest } = r.dormant;
    r.dormant = rest;
    return null;
  }
  if (!deliverAliveWake(authDir, r, r.dormant, wake, null)) return null;
  return `dormant_woken_${wakeName(wake)}, raised_auto`;
}
