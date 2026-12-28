// A neighbour — a second live process of a conversation whose seat another one holds (graph
// @nks/nks-dev, node #14878): the thread's own OpenCode server beside the machine's shared one, a
// second client of one session. It neither takes the seat nor stands one of its own: its stand
// joins the conversation's seat — a register alone, no socket — so its writes are signed by the
// same seat while the holder goes on hearing. Once the holder ends, the seat passes to the
// neighbour that joined it, with no sleep between.
import { ID_PREFIX, method } from "../delivery/index.ts";
import { inSessionScope, runIn, type Scope, scoped } from "../shared/scope.ts";
import { wirePair } from "../shared/spawned-for.ts";
import { realmList } from "./call.ts";
import { CFG } from "./config.ts";
import { notify } from "./doorout.ts";
import { seatRealm } from "./hearing.ts";
import { ledKey } from "./hold.ts";
import { conversationSeat, type HoldRecord, keyOf } from "./holdrecord.ts";
import { normKarta, normName } from "./names.ts";
import { registerMove, seatOfPlace } from "./ratelimit.ts";
import { resolveShortRealm, sameRealm, shortRealm } from "./realms.ts";
import { registerByCall } from "./registergate.ts";
import { resumeWords } from "./resumewords.ts";
import { heldProof } from "./seatproof.ts";
import { neighbourHolds, neighboursWhere } from "./sessionlive.ts";
import { launchBasis } from "./spawned-for.ts";
import { standAnswer } from "./standanswer.ts";
import { refusedWord } from "./standmoves.ts";
import { standRealm, sw } from "./standwords.ts";
import { log } from "./streams.ts";
import type { JsonRpcMessage } from "./types.ts";

/** The seat this session joined without holding it. */
const J = scoped(() => ({ key: null as string | null }));

/** Register this session beside a live conversation holder and notify the thin bridge (#14972). */
export async function joinRecord(
  rec: Pick<HoldRecord, "realm" | "karta" | "name">,
  basis?: ReturnType<typeof launchBasis>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const karta = String(rec.karta);
  const key = keyOf(rec.realm, karta, rec.name);
  // No seat fields: they are the holder's to say, and the server replaces them whole.
  const place = { realm: rec.realm, karta, name: rec.name };
  const r = await registerByCall(registerMove("returns"), seatOfPlace(place, true), {
    ...place,
    ...(basis ? { spawned_for: wirePair(basis) } : {}),
  });
  if (r.isError) return { ok: false, error: refusedWord("register", r, rec.realm) };
  J.key = key;
  notify("info", heldProof(key, place));
  log(`${key}: joined, not taken — another live process of the conversation holds it`);
  return { ok: true };
}

/** On thin-resume replay after a daemon change, join a live conversation holder instead of losing the seat (#14972). */
export async function joinNeighbourOnReplay(
  rec: Pick<HoldRecord, "realm" | "karta" | "name">,
  key: string,
): Promise<
  { resumed: true; key: string; pending: 0; word: string; own: true } | { error: string }
> {
  const joined = await joinRecord(rec);
  return joined.ok
    ? { resumed: true, key, pending: 0, word: resumeWords.joined(rec.name), own: true }
    : { error: joined.error };
}

/** The stand of a neighbour; null — it is none, the stand goes its ordinary way. */
export async function joinSeat(msg: JsonRpcMessage): Promise<JsonRpcMessage | null> {
  const a = msg.params?.arguments ?? {};
  const given = standRealm(msg);
  if (
    CFG.satellite ||
    !inSessionScope() ||
    a.take === true ||
    ledKey() ||
    !given ||
    a.karta == null
  )
    return null;
  const karta = normKarta(a.karta);
  const realm = await seatRealm(given);
  const rec = conversationSeat((r) => String(r.karta) === karta && sameRealm(r.realm, realm));
  if (!rec || (normName(a.name) && normName(a.name) !== rec.name)) return null;
  const key = keyOf(rec.realm, rec.karta, rec.name);
  if (!neighbourHolds(key)) return null;
  if (realm.startsWith("@") && !shortRealm(realm)) await resolveShortRealm(realm, realmList);
  let basis: ReturnType<typeof launchBasis>;
  try {
    basis = launchBasis({ ...a, realm });
  } catch (e) {
    return standAnswer(msg, [(e as Error).message], realm, undefined, true, false);
  }
  const joined = await joinRecord({ realm: rec.realm, karta, name: rec.name }, basis);
  if (!joined.ok) return standAnswer(msg, [joined.error], realm, basis, true, false);
  const head = sw().head(rec.name, karta, realm, "register");
  return standAnswer(msg, [head, resumeWords.joined(rec.name)], realm, basis, false, false);
}

/** The live neighbour that joined the seat `key`: it takes the seat once this session ends. */
export const heirOf = (key: string | null): Scope | null =>
  key ? (neighboursWhere(() => J.key === key)[0] ?? null) : null;

/** The holder let its socket go: the heir returns to the seat by its hold record. `resume` is
 * handed by the caller — this module would close an import loop on it. */
export function passTo(
  heir: Scope,
  key: string,
  resume: (msg: JsonRpcMessage) => Promise<JsonRpcMessage>,
): void {
  void runIn(heir, async () => {
    J.key = null;
    const params = { key };
    const id = `${ID_PREFIX}heir-return`;
    const r = await resume({ jsonrpc: "2.0", id, method: method("resume"), params });
    log(`${key}: its holder ended — ${r.result?.resumed ? "held here now" : r.result?.word}`);
  }).catch((e: Error) => log(`${key}: not passed to the neighbour — ${e.message}`));
}
