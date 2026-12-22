// A local human-input signal is stamped by the bridge, never by its client.
import { envName, method } from "../delivery/index.ts";
import { bindScope, scoped } from "../shared/scope.ts";
import { CFG } from "./config.ts";
import { readHoldRecord, sessionOfBridge, writeHoldRecord } from "./holdrecord.ts";
import { H } from "./holdstate.ts";
import { onDispatcher, tickFor } from "./muxhold.ts";
import { oracleEnginePath } from "./oracle-engine-load.ts";
import { noteMarkHanded, noteTrackedHanded, trackedFor } from "./personmark.ts";
import { registerMove } from "./ratelimit.ts";
import { replayRegister } from "./standing.ts";
import { statusAddress } from "./statusaddr.ts";
import { recordPersonMark } from "./turn-person.ts";
import { type JsonRpcMessage } from "./types.ts";
import { usagePlace } from "./usage.ts";

const GAP = Number(process.env[envName("USAGE_GAP_MS")]) || 60_000;
const P = scoped(() => ({ at: 0, timer: null as ReturnType<typeof setTimeout> | null }));

export const isPersonSaidCall = (msg: JsonRpcMessage): boolean =>
  msg.method === method("person_said");

async function publish(): Promise<void> {
  const place = usagePlace();
  if (!place) return;
  P.at = Date.now();
  try {
    const reply = await replayRegister(place, false, registerMove("once"));
    if (!reply || reply.error || reply.result?.isError) schedule();
  } catch {
    schedule();
  }
}

function schedule(): void {
  if (P.timer) return;
  P.timer = setTimeout(
    bindScope(() => {
      P.timer = null;
      void publish().catch(() => {});
    }),
    Math.max(0, P.at + GAP - Date.now()),
  );
  P.timer.unref?.();
}

export async function runPersonSaid(msg: JsonRpcMessage): Promise<JsonRpcMessage> {
  const now = new Date().toISOString();
  const observed = (msg.params as Record<string, unknown> | undefined)?.observed_at;
  const valid =
    typeof observed === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(observed) &&
    !Number.isNaN(Date.parse(observed)) &&
    new Date(observed).toISOString() === observed;
  if (observed !== undefined && !valid)
    return { jsonrpc: "2.0", id: msg.id, error: { code: -32602, message: "Invalid observed_at" } };
  // A mark later than the clock now: the clock went back (api 0.218.1 stores a future mark as its
  // own now(), no refusal tells it) — a fresh stamp replaces it; the server keeps its greatest.
  const ahead = !!H.personSaidAt && H.personSaidAt > now;
  if (valid && observed > now)
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        ...(H.personSaidAt ? { person_said_at: H.personSaidAt } : {}),
        person_refused: true,
      },
    };
  if (valid && !ahead && H.personSaidAt && observed <= H.personSaidAt)
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: H.personSaidAt ? { person_said_at: H.personSaidAt } : {},
    };
  const stamp = valid ? observed : now;
  if (!H.personSaidAt || ahead || stamp > H.personSaidAt) H.personSaidAt = stamp;
  const mark = H.personSaidAt;
  if (oracleEnginePath()) recordPersonMark(CFG.authDir, sessionOfBridge(), mark);
  const key = H.currentKey;
  const rec = key && readHoldRecord(key, true);
  if (key && rec && rec.url === H.currentUrl)
    writeHoldRecord(key, { ...rec, person_said_at: mark });
  const addr = statusAddress();
  // Queued for the tact, the mark is on its way: a register meanwhile does not carry it again; it
  // is taken once its frame is sent; it never left — the register carries it (personmark.ts).
  const onMux = !!key && onDispatcher(addr?.url ?? null);
  // A seat registered before its session reported (an older daemon's, a non-plugin client's
  // first word) gets person_tracked with the mark, once (personmark.ts trackedFor).
  const tracked = onMux && key ? trackedFor(key) : {};
  const handed = onMux && key ? noteMarkHanded(key, mark) : null;
  const unTrack = tracked.person_tracked && key ? noteTrackedHanded(key) : null;
  const undo = handed ? () => (handed(), unTrack?.()) : null;
  const lost = bindScope(() => (undo?.(), schedule()));
  const sent =
    !!addr &&
    !!undo &&
    tickFor(addr.url, addr.standingId, { person_said_at: mark, ...tracked }, lost);
  if (!sent) undo?.();
  if (!sent && usagePlace()) {
    if (Date.now() - P.at >= GAP) await publish();
    else schedule();
  }
  return { jsonrpc: "2.0", id: msg.id, result: { person_said_at: mark } };
}
