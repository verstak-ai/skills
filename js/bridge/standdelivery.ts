// Local standing replies obey the same harness capability gate as upstream tool replies.
import { serialized } from "./call.ts";
import { noteReturned } from "./conversation.ts";
import { joinSeat } from "./conversationjoin.ts";
import { forHarness } from "./fields.ts";
import { noteHarnessSession, readHoldRecord } from "./holdrecord.ts";
import { initializeSession } from "./initialize.ts";
import { reportEntry } from "./journey.ts";
import { launchSeatAnswer } from "./launchstand.ts";
import { preinitializeWaiting, settlePreinitialize } from "./preinitialize.ts";
import { isResumeCall, runCheck, runResume } from "./resume.ts";
import { withCallOrigin, withSeatOrigin } from "./seatorigin.ts";
import { runStand } from "./stand.ts";
import { standRealm } from "./standwords.ts";
import { state } from "./transport.ts";
import type { JsonRpcMessage } from "./types.ts";

/**
 * An older thin bridge sends its own resume as the session's FIRST message — the
 * harness's initialize queues there behind the resume's own gate and cannot arrive
 * while the return runs, and the return would wait for it until the deadline and
 * lose the seats. The return cannot wait: seed the handshake from the hold record
 * (its client is the harness that stood the seat) and settle the gate, so the
 * deferred reopen in deliver.ts opens the session before the return's register.
 * The harness's own initialize replaces the seed when it arrives, as any handshake does.
 * Called before deliverOne's loop, where the reopen block reads the seeded handshake.
 */
export function seedReturnHandshake(msg: JsonRpcMessage): void {
  if (state.initParams) return;
  const key = typeof msg.params?.key === "string" ? msg.params.key.trim() : "";
  const rec = key ? readHoldRecord(key) : null;
  if (!rec?.client) return;
  initializeSession({
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: rec.client, version: "0" },
  });
  settlePreinitialize(true);
}

/** A harness without a resume word names its session in the stand call (dsh's root seating, #12751). */
function noteNamed(msg: JsonRpcMessage): void {
  const named: unknown = msg.params?.arguments?.harness_session;
  if (typeof named === "string" && named.trim()) noteHarnessSession(named.trim());
}

export const standForHarness = async (
  msg: JsonRpcMessage,
  notice: (r: JsonRpcMessage) => JsonRpcMessage,
) => {
  noteNamed(msg);
  // The agent's stand inside a launch whose seat is held: that seat, nothing sent (#12942).
  const stand = async (): Promise<JsonRpcMessage> =>
    (await launchSeatAnswer(msg)) ?? (await joinSeat(msg)) ?? runStand(msg);
  const run = () => withCallOrigin(msg.id, stand);
  const realm = standRealm(msg);
  const reply = await (!realm && preinitializeWaiting() ? run() : serialized(run));
  if (!realm) reportEntry("no_realm");
  else if (!reply.error && !reply.result?.isError && state.standing && msg.params?.arguments?.karta)
    reportEntry("agent_stood");
  return forHarness(notice(reply));
};
export const resumeByOrigin = async (msg: JsonRpcMessage): Promise<JsonRpcMessage> => {
  const reply = await serialized(() =>
    withSeatOrigin(true, () => (isResumeCall(msg) ? runResume(msg) : runCheck(msg))),
  );
  const { resumed, key } = (reply.result ?? {}) as { resumed?: boolean; key?: string };
  if (resumed && key) noteReturned(key);
  return reply;
};
