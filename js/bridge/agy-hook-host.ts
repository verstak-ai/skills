// Daemon-side handler for Antigravity hooks (graph @nks/nks-dev, node #11537).
// Matches every hook request strictly by BOTH the server standing_id UUID AND the latest holder
// generation (sha256 of the socket URL, rotated on every take/reissue, ordered by monotonic seq):
// evicted or superseded holders, dropped sessions, and new holders of the same name never cross-bind.
import { COMPACTION, ORACLE_WORDS } from "../delivery/index.ts";
import { isAntigravityClient } from "../shared/clients.ts";
import { devOracleCapabilities } from "../shared/dev-oracle.ts";
import { setLang, words } from "../shared/lang.ts";
import { parseCapSet } from "../shared/mediator-lifecycle.ts";
import { runIn, sessionCwd } from "../shared/scope.ts";
import {
  type SeamAgyHookRequest,
  type SeamHookRef,
  type SeamHookRequest,
  type SeamHookResponse,
} from "../shared/seam.ts";
import { hasOracle, hasSecretary } from "./capabilities.ts";
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";
import { currentHolderGen, H } from "./holdstate.ts";
import { bindSource } from "./oracle-source.ts";
import { confirmHookStop, hookStoppedRef, markHookHalts, takeHookStop } from "./orderhalt.ts";
import { extraPlaces } from "./places.ts";
import { armRestored } from "./restoredmark.ts";
import { type BridgeSession } from "./session.ts";
import { forgetGiven } from "./standtail.ts";
import { applyUsage, usagePlace } from "./usage.ts";

function seatHolderOf(
  engine: BridgeSession,
  standingId: string,
): { gen: string; seq: number } | null {
  if (!engine.scope) return null;
  return runIn(engine.scope, () => {
    if (!isAntigravityClient(harnessName())) return null;
    const stopped = hookStoppedRef();
    if (stopped && stopped.id === standingId) return { gen: stopped.gen, seq: stopped.seq };
    const live = currentHolderGen();
    if (!live) return null;
    if (H.door?.standingId === standingId) return live;
    if (extraPlaces().some((p) => p.door.standingId === standingId)) return live;
    return null;
  });
}

export function sessionOfRefs(
  engines: Map<string, BridgeSession>,
  req: Pick<SeamAgyHookRequest, "standing_refs">,
): BridgeSession | null {
  if (!Array.isArray(req.standing_refs) || !req.standing_refs.length) return null;
  for (const raw of req.standing_refs) {
    if (!raw || typeof raw.id !== "string" || typeof raw.gen !== "string") continue;
    const ref: SeamHookRef = { id: raw.id.trim(), gen: raw.gen.trim() };
    if (!ref.id || !ref.gen) continue;
    // Across all sessions holding or recently stopped on ref.id, only the newest holder (max seq)
    // is authoritative: an earlier holder whose generation was superseded by take:true stays unbound.
    let winner: { engine: BridgeSession; gen: string; seq: number } | null = null;
    for (const engine of engines.values()) {
      const h = seatHolderOf(engine, ref.id);
      if (h && (!winner || h.seq > winner.seq)) winner = { engine, gen: h.gen, seq: h.seq };
    }
    if (winner && winner.gen === ref.gen) return winner.engine;
  }
  return null;
}

export function handleAgyHook(
  engines: Map<string, BridgeSession>,
  req: SeamHookRequest,
): SeamHookResponse {
  if (req.harness !== "antigravity" || !("conversation_id" in req) || !req.conversation_id)
    return { bound: false };
  const engine = sessionOfRefs(engines, req as SeamAgyHookRequest);
  if (!engine?.scope) return { bound: false };
  return runIn(engine.scope, () => {
    const newlyActive = markHookHalts();
    bindSource("agy", req.conversation_id ?? "", (req as SeamAgyHookRequest).transcript_path);
    if (req.event === "PreInvocation") {
      const stop = takeHookStop();
      if (stop) return { bound: true, stop };
      if (newlyActive) void applyUsage({}, true).catch(() => {});
      if ((req as SeamAgyHookRequest).context_restored) {
        if (req.lang) setLang(req.lang);
        armRestored();
        forgetGiven();
        const place = usagePlace();
        const reqCaps = (req as SeamAgyHookRequest).capabilities;
        const liveCaps =
          reqCaps === undefined && !CFG.satellite && !CFG.tools && !CFG.pinnedCapabilities
            ? devOracleCapabilities(sessionCwd(), CFG.authDir, CFG.serverUrl)
            : undefined;
        const effectiveRaw = reqCaps ?? liveCaps;
        const capSet = effectiveRaw && effectiveRaw !== "raw" ? parseCapSet(effectiveRaw) : null;
        const useOracle =
          effectiveRaw === "raw" ? false : capSet ? capSet.has("oracle") : hasOracle();
        const useSecretary =
          effectiveRaw === "raw"
            ? false
            : capSet
              ? capSet.has("secretary") || capSet.has("collab")
              : hasSecretary();
        if (useOracle) {
          return {
            bound: true,
            messages: [
              words(ORACLE_WORDS).oracleCompact({
                graph: place?.realm ?? "",
                role: place ? String(place.karta) : undefined,
                seatName: place?.name,
                hasSecretary: useSecretary,
                hasOracle: true,
              }) +
                " " +
                words(COMPACTION).agyTail(),
            ],
          };
        }
        const w = words(COMPACTION);
        const head = place ? w.back(String(place.karta), place.name ?? "", place.realm) : w.bare();
        return { bound: true, messages: [`${head} ${w.agyTail()}`] };
      }
      return { bound: true };
    }
    if (req.event === "PostInvocation" || req.event === "Stop") {
      if (req.event === "Stop") confirmHookStop(req.termination_reason);
      const params =
        req.usage && typeof req.usage === "object" && !Array.isArray(req.usage) ? req.usage : {};
      if (Object.keys(params).length || newlyActive) {
        // Fire-and-forget on the daemon loop: the hook never waits on network I/O (#11537).
        void applyUsage(params, newlyActive).catch(() => {});
        return { bound: true, usage_pushed: true };
      }
      return { bound: true, usage_pushed: false };
    }
    return { bound: true };
  });
}
