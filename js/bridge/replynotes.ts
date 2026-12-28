// What a tool call's own reply tells the bridge about its place: a satellite remembers the
// cases it joins (graph @nks/nks-dev, node #6573); a write through a provisional seat makes
// it the session's own (node #8033).
import { tool } from "../delivery/index.ts";
import { noteInvite } from "./bbcaller.ts";
import { resolveAgainstLed } from "./call.ts";
import { noteCardAnswer } from "./cardanswered.ts";
import { noteCaseEntry } from "./caseexit.ts";
import { noteCaseLeft } from "./caseleft.ts";
import { reportEntry } from "./journey.ts";
import { SEAT_CALLS, seatCallModel } from "./passportmodel.ts";
import { standingAddresses } from "./places.ts";
import { adopts, mainProvisional, noteWork } from "./provisional.ts";
import type { JsonRpcMessage } from "./types.ts";

export async function noteReply(msg: JsonRpcMessage, reply: JsonRpcMessage): Promise<void> {
  noteCaseEntry(msg.params?.name, msg.params?.arguments, reply);
  noteCaseLeft(msg.params?.name, msg.params?.arguments, reply); // a left case's closing is quiet
  noteCardAnswer(msg, reply); // a later repeat of this card enters no turn (#10328)
  const a = msg.params?.arguments;
  if (msg.params?.name === tool("realm") && a?.action === "list") reportEntry("no_realm");
  // The harness's own seat call: what the server took for the seat's model (#334).
  if (msg.params?.name === tool("channel") && a && SEAT_CALLS.has(String(a.action)))
    if (!reply.error && !reply.result?.isError) seatCallModel(a, reply);
  // A graph named by another alias than the seat's (r5 for @owner/slug) is resolved first,
  // or the write would miss the seat it went through (#8592).
  const realm = msg.params?.arguments?.realm;
  if (realm != null && adopts(msg, reply) && mainProvisional())
    await resolveAgainstLed(realm).catch(() => {});
  noteWork(msg, reply);
  noteInvite(msg, reply, standingAddresses()); // a role it called rises under this session's bb thread (#14523)
}
