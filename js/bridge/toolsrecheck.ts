// The bridge's own tools/list over a live session, compared with what the harness was served
// (toolsync.ts): after a transparent re-open, and after a call that went through while the
// harness still holds the built-in sign-in list (handshakeanswer.ts).
import { ID_PREFIX } from "../delivery/index.ts";
import { scoped } from "../shared/scope.ts";
import { annotateToolList } from "./moment.ts";
import { narrowToolList } from "./narrow.ts";
import { saveServerCache } from "./store.ts";
import { emit } from "./streams.ts";
import { harnessListing, recheckTools } from "./toolsync.ts";
import { onReinitialized, post, state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

const R = scoped(() => ({ signIn: false }));

/** Whether the harness's list is the built-in sign-in one. */
export const servedSignIn = (is: boolean): void => void (R.signIn = is);

async function ask(): Promise<JsonRpcMessage | null> {
  const id = `${ID_PREFIX}bridge-tools-${++state.reinitCounter}`;
  let got: JsonRpcMessage | null = null;
  const msg = { jsonrpc: "2.0" as const, id, method: "tools/list", params: {} };
  const take = (m: JsonRpcMessage) => {
    if (m.id === id) got = m;
  };
  await post(msg, take, true);
  const reply = got as JsonRpcMessage | null;
  if (!reply?.result) return reply;
  annotateToolList(reply); // the cache keeps the full annotated list
  saveServerCache({ tools: reply.result });
  R.signIn = false;
  return narrowToolList(reply); // compared with what the harness would see
}

onReinitialized(() => {
  if (harnessListing()) return;
  return recheckTools(ask, emit);
});

/** After a harness call: the sign-in list outlives a session opened without a re-open. */
export async function recheckSignIn(): Promise<void> {
  if (R.signIn && state.sessionId) await recheckTools(ask, emit);
}
