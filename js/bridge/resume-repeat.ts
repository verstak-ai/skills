// A cold return whose process died after the server took it and before hello (graph @nks/nks-dev,
// node #15447): the server holds the new generation, the records the former one, and a request of
// another session is refused holder_changed for good. The saved request is repeated exactly — its own
// key and session — and answers with the same receipt, raising nothing. Its generations go into the
// records, and this process returns by an ordinary request of its own: the former session's name is
// not inherited. The repeat's socket is held until that return evicts it, as a leaving daemon's is
// (handoff.ts): what the server writes into it meanwhile waits in the seat's spool.
import { holdSocket } from "../shared/channel.ts";
import { seatKey } from "../shared/public-address.ts";
import {
  channelEntries,
  type ChannelHoldEntry,
  ResumeRefusedError,
  verifyResumeReceipt,
} from "./disk-resume.ts";
import { letGo } from "./handoff.ts";
import { type HoldRecord, readHoldRecord } from "./holdrecord.ts";
import {
  dropRequest,
  finishReceipts,
  type SavedRequest,
  saveReceipt,
  unfinished,
} from "./resume-files.ts";
import { log } from "./streams.ts";

const HELLO_MS = 4000;

/** taken — the records carry the server's generations; refused — the request is dead; silent — no answer. */
type Outcome = "taken" | "refused" | "silent";

function repeat(
  key: string,
  url: string,
  home: string,
  request: SavedRequest,
  entries: ChannelHoldEntry[],
): Promise<Outcome> {
  return new Promise((resolve) => {
    const { client_key, session_id, server, previous } = request;
    let over = false;
    const end = (outcome: Outcome): void => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      if (outcome === "taken") letGo(holder, key, "the interrupted return is finished");
      else holder.close("the interrupted return is not repeated");
      resolve(outcome);
    };
    const timer = setTimeout(() => end("silent"), HELLO_MS);
    const holder = holdSocket({
      url,
      sessionId: () => session_id,
      resume: () => ({ client_key, previous }),
      confirmHello: (hello) => {
        const gens = verifyResumeReceipt({ payload: { client_key, previous }, entries }, hello);
        if (!gens) return false;
        const seats = entries.map((e) => ({
          key: e.key,
          previous: e.prev,
          holder_gen: gens.get(seatKey(e.prev)) as number,
        }));
        saveReceipt(home, { client_key, server, seats });
        finishReceipts(home, key);
        return true;
      },
      onFrame: (_raw, frame) => void (frame?.type === "hello" && end("taken")),
      onResumeRefused: (code) => {
        log(`return of ${key}: the interrupted one is refused (${code})`);
        end(code === "resume_receipt_mismatch" ? "silent" : "refused");
      },
      onDeadToken: () => end("refused"),
      onStopped: () => end("refused"),
      onServiceAlive: () => {},
    });
  });
}

/**
 * Finish what an earlier process left of the channel's return, before this one makes its own
 * request. false — the server did not answer the repeat: its outcome stays unknown, the records and
 * the request lie as they lay for the next try.
 */
export async function finishReturn(
  key: string,
  server: string,
  home: string,
  session: string | null,
): Promise<boolean> {
  finishReceipts(home, key);
  const rec: HoldRecord | null = readHoldRecord(key);
  if (!rec) return true;
  let entries: ChannelHoldEntry[];
  try {
    entries = channelEntries(key, rec, server);
  } catch (e) {
    if (e instanceof ResumeRefusedError) return true; // the ordinary request says it
    throw e;
  }
  const previous = entries.map((e) => e.prev);
  for (const request of unfinished(home, server, previous)) {
    if (request.session_id === session) continue; // the ordinary request is this very one
    log(`return of ${key}: an interrupted one is repeated first (#15447)`);
    const outcome = await repeat(key, rec.url, home, request, entries);
    if (outcome === "taken") return true;
    if (outcome === "silent") return false;
    dropRequest(home, request.client_key);
  }
  return true;
}
