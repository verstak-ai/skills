// Local standing replies obey the same harness capability gate as upstream tool replies.
import { serialized } from "./call.ts";
import { forHarness } from "./fields.ts";
import { noteHarnessSession } from "./holdrecord.ts";
import { launchSeatAnswer } from "./launchstand.ts";
import { isResumeCall, runCheck, runResume } from "./resume.ts";
import { withCallOrigin, withSeatOrigin } from "./seatorigin.ts";
import { runStand } from "./stand.ts";
import type { JsonRpcMessage } from "./types.ts";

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
  const stand = async (): Promise<JsonRpcMessage> => (await launchSeatAnswer(msg)) ?? runStand(msg);
  return forHarness(notice(await serialized(() => withCallOrigin(msg.id, stand))));
};
export const resumeByOrigin = (msg: JsonRpcMessage) =>
  serialized(() =>
    withSeatOrigin(true, () => (isResumeCall(msg) ? runResume(msg) : runCheck(msg))),
  );
