import { ID_PREFIX, NOTICE_MARK, tool } from "../delivery/index.ts";
import { REPLAY_ID_PREFIX } from "../shared/seam.ts";
import { parseSpawn } from "../shared/spawned-for.ts";
import {
  absorbChannelReply,
  absorbCloseReply,
  absorbRevokeReply,
  expectOwnRevoke,
  sayHoldEnd,
  settleOwnRevoke,
} from "./absorb.ts";
import { refusedAudience } from "./audience.ts";
import { ensureAuth } from "./auth.ts";
import { localAway } from "./away.ts";
import { lastServerAnswer, ownClient } from "./cacheanswer.ts";
import { crossPlaceRefusal, resolveAgainstLed, serialized } from "./call.ts";
import { noteCaseRead } from "./caseread.ts";
import {
  claimReply,
  refused as refusalReply,
  refuseLaunch,
  refuseUnbound,
} from "./claimdelivery.ts";
import { CFG } from "./config.ts";
import { contextCall, localContextRestored, refuseContext } from "./context-gate.ts";
import { deafRefusal } from "./deaf.ts";
// The window's ladder (downwindow.ts) begins with the call's own retry pauses: unsent calls
// always, answer-lost ones only when they are reads (graph @nks/nks-dev, node #4664) — a
// write has no version fence and would land twice.
import { NET_BACKOFF_MS } from "./downwindow.ts";
import {
  AuthPending,
  DownError,
  errorMessage,
  HoldOffError,
  type Outcome,
  TokenRefused,
  UpstreamError,
} from "./errors.ts";
import { evictedRefusal } from "./evicted.ts";
import { forHarness, structuredOf } from "./fields.ts";
import { notPast, ReturnLater } from "./gatestay.ts";
import { liveHearing, rawSeatRefusal, seatRealm } from "./hearing.ts";
import { localHints, takeHints } from "./hints.ts";
import { wakeTakesHints } from "./hintsink.ts";
import { syncHotConfig } from "./hot-config.ts";
import { initializeSession } from "./initialize.ts";
import { returnLaunchSeat } from "./launchreturn.ts";
import { localLeave } from "./leave.ts";
import { isMediatorCall, runMediatorCall } from "./mediators.ts";
import { refuseDelegatedMindWrite } from "./mind-fence.ts";
import { annotateToolList } from "./moment.ts";
import { narrowToolList, outsideSetRefusal } from "./narrow.ts";
import * as oracleCancel from "./oracle-engine-cancel.ts";
import { localHalted } from "./orderhalt.ts";
import { ownerRefusal } from "./owner.ts";
import { isPersonSaidCall, runPersonSaid } from "./person-said.ts";
import { settleMark } from "./personmark.ts";
import { noteLocaleEcho, withPlaceFields } from "./placefields.ts";
import { awaitPreinitialize, preinitializeWaiting } from "./preinitialize.ts";
import { isPulseCall, runPulse } from "./pulse.ts";
import { observeRealityReply, refuseRealityWrite } from "./reality-gate.ts";
import { localRealm, localRealmList } from "./realmask.ts";
import { refusalOf } from "./refusal.ts";
import { rawRegister } from "./registerlock.ts";
import { isRead } from "./repeat.ts";
import { noteReply } from "./replynotes.ts";
import { isCheckCall, isResumeCall } from "./resume.ts";
import { throughGate } from "./returngate.ts";
import { localEnd } from "./runend.ts";
import { satelliteChannelRefusal } from "./satellite.ts";
import { deferredReturn, localSeatless } from "./seatlessgate.ts";
import { withCallOrigin } from "./seatorigin.ts";
import { localServiceSlice } from "./serviceslice.ts";
import { refreshSkills } from "./skillrefresh.ts";
import { rememberBasis } from "./spawned-for.ts";
import { isStandCall } from "./stand.ts";
import { resumeByOrigin, seedReturnHandshake, standForHarness } from "./standdelivery.ts";
import { ensureStanding, isUnattributed, noteStanding, replyText } from "./standing.ts";
import { localStatus } from "./status.ts";
import { withHeard } from "./statusheard.ts";
import { saveServerCache, sleep } from "./store.ts";
import { emit, log } from "./streams.ts";
import { localSuspend } from "./suspend.ts";
import { beginTaking } from "./taking.ts";
import { harnessListing, noteServedTools, recheckTools, watchHarnessListing } from "./toolsync.ts";
import { onReinitialized, post, reinitialize, state, throughReturn } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";
import { takeNotice } from "./update.ts";
import { isUsageCall, runUsage } from "./usage.ts";
import { returnLater, syntheticError } from "./verdict.ts";
onReinitialized(() => {
  if (harnessListing()) return;
  return recheckTools(async () => {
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
    return narrowToolList(reply); // compared with what the harness would see
  }, emit);
});
function withNotice(reply: JsonRpcMessage): JsonRpcMessage {
  const content = withHeard(reply)?.result?.content; // the server's late busy-line word (#289)
  if (!Array.isArray(content)) return reply;
  const notice = takeNotice();
  if (notice && !content.some((c) => NOTICE_MARK.test(c?.text ?? ""))) {
    content.push({ type: "text", text: notice });
  }
  return reply;
}
export async function deliver(msg: JsonRpcMessage, initialized?: () => void): Promise<void> {
  if (oracleCancel.cancelOracle(msg)) return;
  msg = oracleCancel.mapOracleCancellation(msg);
  const listed = msg?.method === "tools/list" ? watchHarnessListing(msg, emit) : null;
  try {
    if (isMediatorCall(msg))
      await oracleCancel.withAcceptedOracle(msg.id, () => deliverOne(msg, initialized), emit);
    else await deliverOne(msg, initialized);
  } finally {
    listed?.();
    settleOwnRevoke(msg);
    // Publication follows the final answer, not an intermediate retry.
    if (msg.method === "tools/call") void refreshSkills();
  }
}
const LOCAL = [
  localStatus,
  localLeave,
  localSuspend,
  localAway,
  localEnd,
  localHalted,
  localRealm,
  localRealmList,
  localHints,
  localContextRestored,
  localServiceSlice,
];
async function deliverOne(msg: JsonRpcMessage, initialized?: () => void): Promise<void> {
  if (msg?.method === "tools/list" || msg?.method === "tools/call") {
    syncHotConfig(emit, msg.method === "tools/call");
  } else if (msg?.method === "initialize") {
    syncHotConfig(emit, false);
  }
  if (refuseLaunch(msg)) return;
  const local = LOCAL.reduce((got, f) => got ?? f(msg), localSeatless(msg) ?? contextCall(msg));
  if (local) {
    emit(withHeard(await local));
    return;
  }
  const isInit = msg?.method === "initialize";
  if (isInit) initializeSession(msg.params);
  // A resume that precedes any initialize seeds the handshake from its hold record, so
  // the deferred reopen below opens the session for the return (standdelivery.ts).
  if (isResumeCall(msg)) seedReturnHandshake(msg);
  const harness = !ownClient();
  const hasId = msg?.id !== undefined && msg?.id !== null;
  let authRetried = false;
  let heldRetried = false;
  let sessionRetried = false;
  let netTries = 0;
  // Across retries the honest verdict is the worst one seen: an attempt that
  // went out with a lost answer is not undone by a later attempt that never left.
  let outcome: Outcome = UpstreamError.NOT_SENT;
  let lastFailure: unknown;
  const note = (e: unknown) => {
    lastFailure = e;
    if (!(e instanceof UpstreamError) || e.outcome === UpstreamError.UNKNOWN) {
      outcome = UpstreamError.UNKNOWN;
    }
  };
  // A tool call's own reply is held back until it has been read for the
  // unattributed mark; everything else the server streams passes through.
  const isToolCall = msg?.method === "tools/call";
  const isStand = isStandCall(msg);
  let heldReply: JsonRpcMessage | null;
  let standingRetried = false;
  const forward = (reply: JsonRpcMessage) => {
    let m = claimReply(msg, reply);
    if (isInit && m.id === msg.id && m.result?.protocolVersion) {
      state.protocolVersion = m.result.protocolVersion;
    }
    if (isInit && m.id === msg.id && m.result && !m.error) initialized?.();
    if (m.id === msg.id) noteStanding(msg, m);
    if (m.id === msg.id && m.result && isInit) saveServerCache({ init: m.result });
    if (m.id === msg.id && msg.method === "tools/list") {
      annotateToolList(m, !!msg.params?.cursor); // the cache keeps the full annotated list
      if (m.result && !msg.params?.cursor) saveServerCache({ tools: m.result });
      m = narrowToolList(m); // the harness gets the narrowed copy, fingerprinted as served
      if (!msg.params?.cursor) noteServedTools(m.result, msg);
    }
    if (isToolCall && hasId && m.id === msg.id) {
      heldReply = m;
      return;
    }
    emit(m);
  };
  let endTaking: (() => void) | null = null;
  for (;;) {
    try {
      oracleCancel.checkOracleCancellation(msg.id);
      if (isCheckCall(msg) && liveHearing()) {
        emit(await resumeByOrigin(msg));
        return;
      }
      // A call outside the served profile is refused before the wait without session or standing.
      const outside = outsideSetRefusal(msg);
      if (outside) return void emit(outside);
      // Wait for the harness's initialize before reopen and standing so writes stay attributed (bb9cfa58).
      if (!isInit && !isStand && msg.method === "tools/call" && preinitializeWaiting())
        await awaitPreinitialize();
      // Deferred initialize: the session opens BEFORE the standing is ensured, so the reopen's
      // session is re-stood before its first call (#13086); only once the initialize settled.
      if (!isInit && !state.sessionId && state.initParams && !preinitializeWaiting())
        await notPast(reinitialize());
      // The session may have turned over under us: rebind; its stop sends nothing (#7439).
      const stop = isInit ? null : await notPast(ensureStanding());
      if (stop ? !hasId : refuseLaunch(msg) || refuseUnbound(msg) || (await refuseContext(msg)))
        return;
      // A taken or deaf seat signs no record (graph @nks/nks-dev, node #6706); a stop answers.
      const taken = stop ?? (hasId ? (evictedRefusal(msg) ?? (await deafRefusal(msg))) : null);
      // A seat stopped or taken: the session's open hints debt rides the refusal (hints.ts).
      if (taken) return void emit(takeHints(refusalReply(msg.id, taken), wakeTakesHints()));
      // The return a seatless run deferred goes ahead of its first turn (seatlessgate.ts).
      const prior = deferredReturn(msg);
      if (prior)
        await resumeByOrigin(prior).catch((e: Error) => log(`deferred return: ${e.message}`));
      await returnLaunchSeat(msg); // a launch's continuation takes its run's seat back first
      if (isStand) {
        if (await refuseDelegatedMindWrite(msg)) return;
        emit(await standForHarness(msg, withNotice));
        return;
      }
      if (isResumeCall(msg) || isCheckCall(msg)) {
        // Plugin's automatic return over the session opened above (#5140).
        emit(await resumeByOrigin(msg));
        return;
      }
      if (isUsageCall(msg)) {
        // Session usage into the seat's attrs (graph @nks/nks-dev, node #6271).
        emit(await serialized(() => runUsage(msg)));
        return;
      }
      if (isPersonSaidCall(msg)) {
        emit(await serialized(() => runPersonSaid(msg)));
        return;
      }
      if (isPulseCall(msg)) {
        // The harness's word on its turn, for the seat's pulse (graph @nks/nks-dev, node #7529).
        emit(runPulse(msg));
        return;
      }
      heldReply = null;
      const ch = msg.params?.arguments ?? {};
      const onChannel =
        hasId && msg.method === "tools/call" && msg.params?.name === tool("channel");
      const takes = onChannel && ["connect", "mint", "register"].includes(String(ch.action));
      if (takes && ch.action === "register" && ch.spawned_for)
        rememberBasis(ch, parseSpawn(ch.spawned_for));
      if (!isMediatorCall(msg) && (await refuseDelegatedMindWrite(msg))) return;
      if (takes && ch.realm != null) ch.realm = await seatRealm(ch.realm);
      else if (onChannel) await resolveAgainstLed(ch.realm);
      // A satellite bridge moves only its own .sub-N seat.
      const satWord =
        hasId && msg.method === "tools/call" && msg.params?.name === tool("channel")
          ? satelliteChannelRefusal(msg.params.arguments ?? {})
          : null;
      const cross = satWord
        ? {
            jsonrpc: "2.0",
            id: msg.id,
            result: { isError: true, content: [{ type: "text", text: satWord }] },
          }
        : hasId
          ? crossPlaceRefusal(msg)
          : null;
      if (cross) return void emit(cross);
      if (isMediatorCall(msg)) {
        if (await refuseContext(msg)) return;
        return void emit(forHarness(withNotice(await runMediatorCall(msg))));
      }
      // Taking an owner-role seat by a raw channel move needs the human's word (owner.ts); a
      // seat another session hears is not taken raw (graph @nks/nks-dev, node #6706).
      const notOwner = takes
        ? ((await ownerRefusal(ch.realm, ch.karta)) ?? (await rawSeatRefusal(msg)))
        : null;
      if (notOwner) {
        emit({
          jsonrpc: "2.0",
          id: msg.id,
          result: { isError: true, content: [{ type: "text", text: notOwner }] },
        });
        return;
      }
      if (await refuseContext(msg)) return;
      if (await refuseRealityWrite(msg)) return;
      await sayHoldEnd(msg); // the vest before the token dies with the seat (#12779)
      expectOwnRevoke(msg); // close 4001 may outrun the reply: the bridge must know it revoked
      if (
        msg.method === "tools/call" &&
        msg.params?.name === tool("channel") &&
        msg.params.arguments
      )
        // Seat fields go on the five raw channel calls too (graph @nks/nks-dev, node #5174).
        msg.params.arguments = withPlaceFields(msg.params.arguments);
      // Raw connect/mint runs under an intent until the hold record (graph @nks/nks-dev, node #6706).
      endTaking =
        msg.params?.name === tool("channel") ? beginTaking(msg.params.arguments ?? {}) : null;
      const raw = () => rawRegister(msg.params?.arguments ?? {}, () => post(msg, forward));
      const send = () => (takes ? withCallOrigin(msg.id, raw) : post(msg, forward));
      // Every upstream initialize goes through the machine's gate (returngate.ts, #11375): a thin
      // bridge's replayed handshake to a session new to it (a successor after a handover or a
      // self-update) as a return; any other (new thin bridges after a plugin reload) as an open.
      const replayed = String(msg.id).startsWith(REPLAY_ID_PREFIX);
      await (!isInit
        ? send()
        : replayed
          ? throughReturn(send, true)
          : throughGate(CFG.serverUrl, send, "open"));
      const held = heldReply as JsonRpcMessage | null;
      const sentArgs = takes ? msg.params?.arguments : undefined;
      const ok = !!held && !held.error && !held.result?.isError;
      // The human mark never blocks a raw register (personmark.ts): refused by it — once more without it.
      if (held && sentArgs && settleMark(sentArgs, ok, refusalOf(held)?.rule, replyText(held))) {
        log("register refused by its person_said_at — registering again once without it");
        endTaking?.();
        continue;
      }
      if (held && msg.params?.name === tool("channel") && msg.params.arguments)
        noteLocaleEcho(msg.params.arguments, replyText(held), structuredOf(held));
      if (held) {
        observeRealityReply(msg, held);
        if (state.standing && isUnattributed(held)) {
          // The binding this session trusted is gone on the server's side — a
          // silent turnover, a platform that lost it, a header nobody honoured.
          // A refused channel call applied nothing: re-bind and say the word again,
          // once. A write that went through with a warning is already on record
          // without its author; all that can be saved is the next one.
          state.standingSession = null;
          const refused = !!held.result?.isError;
          if (refused && !standingRetried) {
            standingRetried = true;
            log("the call ran unattributed — re-binding the standing and repeating it once");
            await ensureStanding();
            if (state.standingSession !== state.sessionId) await ensureStanding(); // one passing refusal is not the hour
            if (state.standingSession === state.sessionId) {
              endTaking?.();
              continue;
            }
          } else {
            log(
              `a write went out unattributed (${replyText(held).slice(0, 120)}) — the standing is re-bound before the next call`,
            );
          }
        }
        // connect/mint: the bridge takes the socket and appends how to listen; the reply notes
        // the place — a satellite's case join, a provisional seat's first write (replynotes.ts).
        await noteReply(msg, held);
        const reply = absorbCloseReply(msg, absorbRevokeReply(msg, absorbChannelReply(msg, held)));
        // Hint fields only for the bridge; a session whose wake shows no block keeps them in the text.
        const shown = forHarness(withNotice(takeHints(reply, wakeTakesHints())));
        noteCaseRead(msg.params?.name, msg.params?.arguments, shown); // as the harness gets it (#11594)
        emit(shown);
      }
      endTaking?.();
      return;
    } catch (e) {
      endTaking?.();
      if (e instanceof oracleCancel.OracleCancelled)
        return void emit(oracleCancel.oracleCancelledReply(msg.id, outcome, lastFailure));
      if (e instanceof ReturnLater) return void (hasId && emit(returnLater(msg.id, e, outcome)));
      note(e);
      if (oracleCancel.isOracleCancelled(msg.id))
        return void emit(oracleCancel.oracleCancelledReply(msg.id, outcome, e));
      if (
        e instanceof UpstreamError &&
        e.kind === "network" &&
        e.retryable &&
        netTries < NET_BACKOFF_MS.length &&
        (e.outcome === UpstreamError.NOT_SENT || isRead(msg))
      ) {
        const pause = NET_BACKOFF_MS[netTries++];
        log(`${e.message} — knocking again in ${pause}ms (${netTries}/${NET_BACKOFF_MS.length})`);
        await new Promise((r) => setTimeout(r, pause));
        continue;
      }
      if (e instanceof UpstreamError && e.kind === "auth" && !authRetried) {
        authRetried = true;
        try {
          await ensureAuth(e.message, { force: true, rejected: e.presented });
          continue;
        } catch (authErr) {
          if (authErr instanceof HoldOffError && authErr.retryNow && !heldRetried) {
            // The first early refusal of a needed refresh: the same call was
            // witnessed succeeding a moment later, so the bridge repeats it
            // once itself instead of telling anyone to (#4794).
            heldRetried = true;
            authRetried = false;
            log(`${authErr.message} — repeating the call once`);
            await sleep(300);
            continue;
          }
          const standIn = hasId && harness ? lastServerAnswer(msg) : null;
          if (standIn) {
            log(`${msg.method} answered from the last server answer — ${errorMessage(authErr)}`);
            if (isInit) initialized?.();
            emit(standIn);
            return;
          }
          if (authErr instanceof TokenRefused) {
            if (hasId) emit(syntheticError(msg.id, authErr.message, outcome, "dead"));
            return;
          }
          if (authErr instanceof AuthPending) {
            // A login waiting for a click is repaired by the human alone: no
            // retry and no waiting shortens it, so the verdict sends the link on.
            if (hasId) emit(syntheticError(msg.id, authErr.message, outcome, "human"));
            return;
          }
          // A hold-off is not a failed authorization: the grant is whole and
          // nothing was judged. Naming it "failed" sent readers off to mend a
          // grant nobody had touched.
          const held = authErr instanceof HoldOffError;
          const message = errorMessage(authErr);
          log(`${held ? "authorization holding off" : "authorization failed"}: ${message}`);
          if (hasId) {
            emit(
              syntheticError(
                msg.id,
                `${held ? "authorization holding off" : "authorization failed"}: ${message}`,
                outcome,
                held && (authErr.retryNow ? "knock" : "wait"),
              ),
            );
          }
          return;
        }
      }
      let metDown: DownError | null = null;
      if (e instanceof UpstreamError && e.kind === "session" && !sessionRetried && !isInit) {
        sessionRetried = true;
        try {
          await notPast(reinitialize());
          continue;
        } catch (reErr) {
          if (reErr instanceof ReturnLater)
            return void (hasId && emit(returnLater(msg.id, reErr, outcome)));
          // A reopen that met the down window, or whose own knock failed in the down
          // family (downwindow.ts), is the server being down — not a session that cannot
          // be recovered, and no word a reader can act on. The call answers the down
          // word below: nothing was applied — the 404 saw to that — and the call is not
          // sent again; the bridge knocks again by itself.
          if (!(reErr instanceof DownError)) {
            if (hasId)
              emit(
                syntheticError(msg.id, `session recovery failed: ${errorMessage(reErr)}`, outcome),
              );
            return;
          }
          metDown = reErr;
        }
      }
      // What the answer names: the caught error, or the window's word when the reopen met it.
      const failure: unknown = metDown ?? e;
      if (
        failure instanceof UpstreamError &&
        (failure.kind === "network" || (failure.kind === "auth" && harness)) &&
        hasId
      ) {
        const cached = lastServerAnswer(msg);
        if (cached) {
          log(`${failure.message} — ${msg.method} answered from the last server answer`);
          if (isInit) initialized?.();
          emit(cached);
          return;
        }
      }
      const reason =
        failure instanceof UpstreamError
          ? failure.kind === "auth" && authRetried
            ? refusedAudience(failure.message)
            : failure.message
          : `bridge internal error: ${errorMessage(failure)}`;
      log(`request ${hasId ? msg.id : `(notification ${msg?.method})`} failed: ${reason}`);
      if (hasId)
        emit(
          syntheticError(msg.id, reason, outcome, failure instanceof DownError ? "down" : false),
        );
      return;
    }
  }
}
