// Hold record when a session leaves an unreleased seat (graph @nks/nks-dev, nodes #5067, #6649).
import { envName } from "../delivery/index.ts";
import { channelTokenOf } from "../shared/api/channel.ts";
import { bindScope } from "../shared/scope.ts";
import { joinedCases } from "./caseexit.ts";
import { channelSessionOf } from "./channelnamed.ts";
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";
import {
  HOLD_RECORD_MAX_AGE_MS,
  readHoldRecord,
  sessionOfBridge,
  writeHoldRecord,
} from "./holdrecord.ts";
import { H } from "./holdstate.ts";
import { extraPlaces, rememberExtraStatus } from "./places.ts";
import { state } from "./transport.ts";

const FRESHEN_MS = Number(process.env[envName("HOLD_FRESHEN_MS")]) || HOLD_RECORD_MAX_AGE_MS / 12;

/**
 * While a seat is held, its record is freshened by the bridge itself, not only by the plugin's
 * checks: a harness that never names its session (Claude Code) would age the record past its
 * term under a live seat, and a reader by age would find no seat (graph @nks/nks-dev, node #9272).
 * Returns the stop.
 */
export function keepHeldRecordFresh(): () => void {
  const t = setInterval(bindScope(freshenHeldRecords), FRESHEN_MS);
  t.unref();
  return () => clearInterval(t);
}

/**
 * Refreshes `at` of an existing hold record when the session leaves: the record's term
 * counts from the socket's last life, and an erased record is not revived.
 * Counted from the last write, a seat held past the term without a new busy line would
 * leave with an expired record; a dead socket stamps its last life, not now.
 */
export function keepHoldRecord(): void {
  const s = state.standing;
  const key = H.currentKey;
  if (!s || !key || !H.currentUrl) return;
  const alive = !!H.holder?.alive;
  const at = alive ? Date.now() : Math.max(H.holder?.heardAt ?? 0, H.heardAt);
  const ch = { url: H.currentUrl, statusUrl: H.currentStatusUrl, cwd: H.standCwd };
  const was = readHoldRecord(key, true);
  if (was && at > (was.at ?? 0))
    writeHoldRecord(
      key,
      {
        ...was,
        realm: s.realm,
        karta: s.karta,
        name: s.name ?? "",
        url: ch.url,
        statusUrl: ch.statusUrl,
        cwd: ch.cwd ?? was.cwd,
        client: harnessName(),
        key,
        channel_session: channelSessionOf(channelTokenOf(ch.url) ?? "") ?? was.channel_session,
      },
      false,
      at,
    );
  if (!alive) return; // only a live socket refreshes the extra seats
  for (const p of extraPlaces()) {
    const r = readHoldRecord(p.door.key, true);
    if (r) rememberExtraStatus(p.door.key, { ...ch, cwd: ch.cwd ?? r.cwd }, r.status ?? "");
  }
}

/**
 * A session is named to a bridge that already holds a seat (a return from disk before the
 * plugin's word): the records of the held seats, main and beside, carry it at once — an
 * unsigned record under a live holder reads as a seat any named session of the harness may
 * take as its own (graph @nks/nks-dev, node #6702).
 */
export function signHeldRecord(): void {
  refreshHeldRecord();
  const key = H.currentKey;
  if (!key || !H.holder?.alive || !sessionOfBridge()) return;
  for (const k of [key, ...extraPlaces().map((p) => p.door.key)]) {
    const rec = readHoldRecord(k); // seats beside in other graphs share the channel and its url
    if (rec && !rec.session && rec.url === H.currentUrl) writeHoldRecord(k, rec);
  }
}

/** The held seat's record and those of its seats beside in other graphs, on the same channel. */
function freshenHeldRecords(): void {
  refreshHeldRecord();
  if (!H.holder?.alive || !H.currentUrl) return;
  const ch = { url: H.currentUrl, statusUrl: H.currentStatusUrl };
  for (const p of extraPlaces()) {
    const r = readHoldRecord(p.door.key, true);
    if (!r || r.left || r.url !== H.currentUrl) continue;
    if (typeof r.at === "number" && Date.now() - r.at < HOLD_RECORD_MAX_AGE_MS / 2) continue;
    rememberExtraStatus(p.door.key, { ...ch, cwd: r.cwd }, r.status ?? "");
  }
}

/**
 * The record of the seat this bridge holds now, past half its term, is rewritten with a fresh
 * `at`: counted from the take (or a satellite's pause), it would expire under the live seat and
 * the next reader would erase it (case №954). Only the held seat's own record (same address);
 * others' and unheld records age as before. The era (stoodAt) stays.
 */
function refreshHeldRecord(): void {
  const key = H.currentKey;
  if (!key || !H.holder?.alive || !H.currentUrl) return;
  const rec = readHoldRecord(key, true);
  if (!rec || rec.left || rec.url !== H.currentUrl) return;
  if (typeof rec.at === "number" && Date.now() - rec.at < HOLD_RECORD_MAX_AGE_MS / 2) return;
  // The cases joined now, not a former pause's list (suspend.ts): a case left is not seeded again.
  writeHoldRecord(key, { ...rec, cases: CFG.satellite ? joinedCases() : rec.cases }, CFG.satellite);
}
