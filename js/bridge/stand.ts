// The stand tool — the bridge's tool that takes a standing in one call (graph
// @nks/nks-dev: phenomenon #4511, inquiry #4508, transformation #4504). It never
// reaches the server: the bridge runs it with the same calls an agent used to make by
// the standing skill — the board, the derived name, connect and register (or register
// alone when this bridge already holds the socket: a live standing is not rotated
// without cause), a knock into the human's seat by the full
// address from the wire (once per session: a second join is a repeat, not a talk), busyness.
// No role inbox hook is armed (#6973); the role queue is read by orientation.
// One answer: name, watchdog command, waiting frames, knock receipt. A call with
// status on a seat the bridge already holds is busyness only (status.ts, #6509).
// No stand tool in a session means tools bypass the bridge or the bridge is an old build.
import { isAbsolute } from "node:path";

import { tool } from "../delivery/index.ts";
import { scoped, sessionCwd } from "../shared/scope.ts";
import { wirePair } from "../shared/spawned-for.ts";
import { alive, type BoardEntry, listens, nameOf, readBoard } from "./board.ts";
import {
  type AskedHearing,
  besideRefusal,
  callTool as call,
  leadsOtherPlace,
  otherPlaceWord,
  realmList,
  short,
  unresolvedRefusal,
} from "./call.ts";
import { resolveStandLaunch } from "./claimdelivery.ts";
import {
  askedHearing,
  boardHearing,
  ledHere,
  ofSeat,
  seatKarta,
  seatRealm,
  unresolvedAgent,
} from "./hearing.ts";
import {
  awaitHello,
  doors,
  hasStatusAddressFor,
  heldKey,
  holdsStanding,
  isParked,
  ledKey,
  noteStandCwd,
  standingIdIn,
  wasEvicted,
} from "./hold.ts";
import { keyOf, noteSeatBase } from "./holdrecord.ts";
import { stoppedDuring, stoppedSince, stopsNow } from "./holdstate.ts";
import { knock, resetKnocks } from "./knock.ts";
import { takeReturnFailed } from "./launchreturn.ts";
import { heardOnReturn, returnToStanding } from "./leave.ts";
import { listenBlock, selfHeard } from "./listen.ts";
import { clearingRegister } from "./modelclear.ts";
import {
  deriveParts,
  fitName,
  git,
  joinName,
  NAME_MAX,
  nameFault,
  normKarta,
  normName,
  sanitize,
} from "./names.ts";
import { ownerRefusal } from "./owner.ts";
import { placeFields, rememberStandModel, type SeatMove } from "./placefields.ts";
import { previousRole } from "./prevrole.ts";
import * as provisional from "./provisional.ts";
import { registerMove, seatOfPlace, throughRateLimitAnswer } from "./ratelimit.ts";
import { otherRealm, resolveShortRealm, shortRealm } from "./realms.ts";
import { registerByCall } from "./registergate.ts";
import { resumeFromDisk, takeLapsed } from "./resume.ts";
import { resumeWords } from "./resumewords.ts";
import { SATELLITE_TTL_S, satelliteGate, satelliteListenWord, ttlRefused } from "./satellite.ts";
import { baseOf, nameKept, type Resumed, seatFor, theirsByRecord } from "./separate.ts";
import { rememberBasis, runWorktreeForBasis } from "./spawned-for.ts";
import { standAgainWord } from "./standagain.ts";
import { standAnswer } from "./standanswer.ts";
import { isDirectory } from "./standcwd.ts";
import { besideHoldsMain, ledIn, refusedWord, releasePrior } from "./standmoves.ts";
import { standTail } from "./standtail.ts";
import { connectInMove, heldAddress, registerRefused, stopGuard } from "./standundo.ts";
import { boardHeaders, guardStand, needRealmKarta, standRealm, sw } from "./standwords.ts";
import { busyLine, publishStatus, standStatusOnly, TAKE_PATH, TURNED_GUIDANCE } from "./status.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

/** One repeat of the call after a refused return to a left seat. */
const R = scoped(() => ({ again: false }));

/** The name of the seat the bridge leads — for the one-standing-per-bridge refusal. */
const ledName = (): string => state.standing?.name ?? "";

export { isDirectory, STAND_TOOL_NAME, standTool } from "./standtool.ts";
export { isStandCall } from "./standwords.ts";

/** Every answer of the stand call passes the stop guard (standundo.ts, #7439). */
export const runStand = (msg: JsonRpcMessage): Promise<JsonRpcMessage> =>
  guardStand(msg, () =>
    stopGuard(msg, async () =>
      standOnce(await previousRole(msg, provisional.takesProvisional(msg))),
    ),
  );

async function standOnce(msg: JsonRpcMessage): Promise<JsonRpcMessage> {
  // Busyness on a seat the bridge already holds — the line only (#6509).
  const statusOnly = await standStatusOnly(msg);
  if ("reply" in statusOnly) return statusOnly.reply;
  const a = msg.params?.arguments ?? {};
  const auto = provisional.takesProvisional(msg);
  const stopsBefore = stopsNow(); // an owner's 4001 met by this call's own return ends it (#7439)
  const move = registerMove("returns", () => stoppedDuring(stopsBefore)); // its return's move begins here
  let realm = standRealm(msg);
  let karta = a.karta != null ? normKarta(a.karta) : "";
  const lines: string[] = [];
  let createdHere = false;
  const fail = (): Promise<JsonRpcMessage> => standAnswer(msg, lines, realm, undefined, true);
  if (!realm || !karta) {
    lines.push(
      needRealmKarta(statusOnly.miss, statusOnly.of) +
        (await standAgainWord(realm, karta, statusOnly.miss)),
    );
    return fail();
  }
  const model = typeof a.model === "string" && a.model.trim() ? a.model : undefined;
  rememberStandModel(model);
  const askedCwd = typeof a.cwd === "string" && a.cwd.trim() ? a.cwd.trim() : undefined;
  if (askedCwd && !isDirectory(askedCwd))
    return (lines.push(sw().badCwd(askedCwd, !isAbsolute(askedCwd))), fail());
  const nameNotes: string[] = takeReturnFailed(); // the thread's own return that did not come off
  // An explicit name is taken as is or refused aloud: a silently shortened one addresses ANOTHER
  // seat (#5068). A derived name is cut to the server's limit with a note after the header.
  const asked = normName(a.name);
  const fault = asked ? nameFault(asked) : null;
  if (asked && fault) return (lines.push(sw().badName(asked, fault, NAME_MAX)), fail());
  realm = await seatRealm(realm); // @owner/slug before any server call (#5838, #8677; hearing.ts)
  const launch = await resolveStandLaunch(a, realm, realmList);
  if (launch.error) return (lines.push(launch.error), fail());
  const basis = launch.basis;
  const done = (isError = false): Promise<JsonRpcMessage> =>
    standAnswer(msg, lines, realm, basis, isError, createdHere);
  const cwd = askedCwd ?? (runWorktreeForBasis(basis, isDirectory) || sessionCwd());
  // The owner's role — only on the human's word (owner.ts, #6550 p.2).
  const notOwner = await ownerRefusal(realm, karta);
  if (notOwner) return (lines.push(notOwner), done(true));
  // A subagent's satellite seat (satellite.ts, #6002): only on a satellite bridge, and only it there.
  const gate = await satelliteGate(a, realm, karta, asked);
  if (gate && !gate.ok) return (lines.push(gate.refusal), done(true));
  const sat = gate?.ok ? { name: gate.name, caller: gate.caller } : null;
  if (gate?.ok) realm = gate.realm ?? realm; // resolved by the caller's inbox (realmapi.ts)
  if (gate?.ok) nameNotes.push(...gate.notes);
  if (realm.startsWith("@") && !shortRealm(realm)) await resolveShortRealm(realm, realmList);
  rememberBasis({ realm, karta }, basis);
  const parts = asked || sat ? null : deriveParts(model, cwd);
  const fitted = parts ? fitName(parts) : null;
  const derived = asked || sat ? "" : (fitted?.name ?? "");
  const kept = asked || sat || auto || basis || a.take === true ? null : nameKept(realm, karta);
  let name = asked || sat?.name || kept || provisional.derivedSeat(derived, auto, basis);
  const base = sat ? "" : name; // base of a seat beside: the derived or explicit name (#6706)
  karta = seatKarta(realm, karta, name); // "agent" — the own seat's role, before any check (hearing.ts)
  // The bridge already stands on a separate seat of this name — go there (#5407); take=true calls the name itself.
  const led0 = state.standing && !otherRealm(state.standing.realm, realm) ? state.standing : null;
  // The bridge remembers the base of a seat beside (#6706); it cannot be guessed from the name's
  // shape: glm-5.3 is not a seat beside glm-5.
  const ledSuffix =
    !!base &&
    !!led0 &&
    String(led0.karta) === String(karta) &&
    led0.name !== base &&
    baseOf(led0.realm, led0.karta, led0.name ?? "") === base;
  // A taken seat beside is no return: seatFor picks the next seat beside (#6706).
  const besideTaken = ledSuffix && !!led0 && wasEvicted(led0.realm, led0.karta, led0.name ?? "");
  if (ledSuffix && !besideTaken && a.take !== true) name = led0?.name ?? name;
  // take=true onto another named seat of the call's graph — the main one or one beside: the
  // led one is released (#7553).
  const ledThere = sat ? undefined : ledIn(realm);
  // A provisional seat (#7972) is replaced by an explicit stand as by take=true — only it (#5164).
  const replaces = provisional.replacesProvisional(realm, auto);
  const prior =
    (a.take === true || replaces) &&
    ledThere?.name &&
    (ledThere.name !== name || String(ledThere.karta) !== karta)
      ? { ...ledThere, id: standingIdIn(realm) } // the seat life a release ends (siblingrelease.ts)
      : null;
  if (parts && fitted && fitted.cut.length) {
    const what = fitted.cut.map((k) => sw().cutPart(k)).join(", ");
    nameNotes.push(sw().nameCut(joinName(parts), NAME_MAX, name, what));
  }
  if (!asked && !sat && !model) nameNotes.push(sw().noModel());
  const room = typeof a.room === "string" && a.room.trim() ? a.room.trim() : null;
  // One standing per bridge (#5154): another seat while leading one only on explicit
  // take=true. A graph name unresolved to @owner/slug is refused, not guessed (#5838);
  // so is an unresolved role sentinel (hearing.ts).
  const unresolved = unresolvedRefusal(realm) ?? unresolvedAgent(karta, "connect");
  if (unresolved) return (lines.push(unresolved), done(true));
  const led = besideTaken ? null : leadsOtherPlace(realm, karta, name);
  if (led && a.take !== true && !replaces) {
    // Another session listens on the asked seat — no bare take=true advice: own name after a silent probe, another's on the human's word (#6706, #6976).
    // An unread board gives no take=true advice either: the bridge does not know who listens.
    const hearing = await askedHearing(realm, karta, name, cwd, true); // bounded at the gate
    lines.push(otherPlaceWord(led, keyOf(realm, karta, name), name === ledName(), hearing));
    return done(true);
  }
  // A seat of another graph stands beside on the channel the bridge holds (#5838).
  const noChannel = besideRefusal(realm, "stand");
  if (noChannel) {
    lines.push(noChannel);
    return done(true);
  }
  // take=true off a main seat with seats beside: no channel move is built — refused before connect (#6499).
  const holdsMain = prior ? besideHoldsMain(realm, prior, name) : null;
  if (holdsMain) return (lines.push(holdsMain), done(true));
  const prim = state.standing;
  const beside = !!prim && otherRealm(realm, prim.realm) && !holdsStanding(realm, karta, name);
  // The session directory goes into the hold record: a re-raised bridge returns the seat by it (#5140).
  noteStandCwd(cwd);
  const here = (move: SeatMove = "register") => placeFields({ realm, karta, name }, true, move); // seat fields on every registration (#5174)
  // The named seat — main or beside — with its id as held, or as the connect answer gives it.
  const seat = seatOfPlace({ realm, karta, name }, true);
  const reg = () =>
    registerByCall(move, seat, {
      realm,
      karta,
      name,
      ...here(),
      ...(basis ? { spawned_for: wirePair(basis) } : {}),
    });
  const { register, kept: modelKept } = clearingRegister(reg, realm); // register keeps a model (#7591)
  // 1. The board — before any change.
  const board = await call(tool("channel"), { action: "list", realm });
  if (board.isError) {
    lines.push(sw().boardUnread(short(board.text)));
    return done(true);
  }
  // Fields or server prose (board.ts, #4514). Controlling moves — rotation and knock —
  // only on a recognized unambiguous form; otherwise an honest refusal.
  const bd = readBoard(board);
  const { entries, recognized, declared } = bd;
  let own = entries.filter((e) => ofSeat(e, karta, name));
  // The header count disagrees with the parsed lines — who listens is unknown (hearing.ts):
  // no blind rotation; an explicit take=true is the doer's word.
  const unread = declared != null && declared !== entries.length;
  const hearing = (n: string): AskedHearing => boardHearing(bd, karta, n);
  if (!recognized || own.length > 1 || (hearing(name) === "unknown" && a.take !== true)) {
    lines.push(
      !recognized
        ? sw().boardUnknown(short(board.text, 160), ...boardHeaders())
        : own.length > 1
          ? sw().boardAmbiguous(own.length, name, karta)
          : sw().boardCount(declared ?? 0, entries.length),
    );
    return done(true);
  }
  // A former bridge of this session holds the name — ours, taken back; another session —
  // stand beside on name.N with hearing; never sign with someone else's seat (#6706).
  let ownSession = false;
  let byRecord: Resumed | null = null; // own seat returned by the hold record (seatFor)
  // Base of a seat beside: an explicit seat-beside name — its base, not base.N.N; a derived one is its own base (#6706).
  const root = !base ? "" : asked || kept ? baseOf(realm, karta, base) : base;
  // A seat of another graph stands by register, which takes no hearing: the seat is chosen the same way.
  if (base && (a.take !== true || beside) && name === base) {
    const seat = await seatFor(realm, karta, base, hearing, beside, cwd, root);
    const choice = seat.choice;
    byRecord = seat.resumed;
    if ("refusal" in choice) {
      lines.push(choice.refusal);
      return done(true);
    }
    name = choice.name;
    ownSession = choice.own;
    own = entries.filter((e) => ofSeat(e, karta, name));
    if (own.length > 1) {
      lines.push(sw().boardAmbiguous(own.length, name, karta));
      return done(true);
    }
    if (choice.note) nameNotes.push(choice.note);
  }
  // Before connect: this choice's base into the record and the base file (#6706).
  if (base) noteSeatBase(keyOf(realm, karta, name), root);
  const take = a.take === true || ownSession;
  // Seats of the former name standard (host.repo.branch) of the same host and repo are
  // orphans after the move to host.repo.model: cases hold their address, nobody listens. The former name is
  // told by a third part equal to a local branch — otherwise it is a neighbour on another
  // model, and its seat must not be touched.
  const stem = name.split(".").slice(0, 2).join(".");
  const branches = new Set(
    git(["branch", "--format=%(refname:short)"], cwd)
      .split("\n")
      .map((x) => sanitize(x.trim()))
      .filter(Boolean),
  );
  const legacy = entries.filter((e): e is BoardEntry & { address: string } => {
    if (sat || e.address === null) return false; // the caller's former seats are not the satellite's business
    if (e.karta !== karta || nameOf(e.address) === name) return false;
    const own = nameOf(e.address);
    if (!own.startsWith(`${stem}.`)) return false;
    const third = own.slice(stem.length + 1);
    return branches.has(third) && alive(e);
  });
  for (const e of legacy) nameNotes.push(sw().legacy(e.address, realm, karta));
  if (unread) lines.push(sw().boardCountFound(declared ?? 0, entries.length));
  const mine = own[0];

  // 2. Held socket — register; former own session — connect; another session stands beside (#6706).
  let how: string;
  let heardHere: boolean;
  // Own seat whose socket the bridge is reopening itself: the board still reads it listening — it is us.
  const reopening = !sat && !holdsStanding(realm, karta, name) && ledHere(realm, karta, name);
  const listensElsewhere =
    !!mine && listens(mine) && !holdsStanding(realm, karta, name) && !reopening;
  // A bridge raised again under a seat the former bridge of this directory held: the seat
  // returns from disk, not rotated — same address, hooks and queue (#5061). A board still
  // reading "listening" was handled above by record, with hearing (seatFor; #6706). A
  // satellite never returns from disk (satellite.ts); another named session's record is
  // its seat — only its bridge returns it (#6706).
  const fresh =
    !sat &&
    !take &&
    !reopening &&
    !holdsStanding(realm, karta, name) &&
    !isParked(realm, karta, name) &&
    !theirsByRecord(keyOf(realm, karta, name));
  const resumed =
    byRecord ?? (fresh && !listensElsewhere ? await resumeFromDisk(realm, karta, name) : null);
  // The return by record met the owner's 4001: the agent is stopped — the stop word, no connect after it (#7439).
  const stopped = stoppedSince(stopsBefore, keyOf(realm, karta, name));
  if (stopped) {
    lines.push(stopped);
    return done(true);
  }
  const extra: string[] = []; // lines after the answer's header
  // This bridge held the socket before the call (own register, return from disk): no hello wait.
  let socketBefore = false;
  let priorKept = false;
  // take=true is an explicit new entry cycle: connect even when the socket is already ours.
  if (beside) {
    // A channel holds seats in several graphs: register adds the seat on the same socket;
    // connect would open a second channel (#5838). The seat beside it replaces goes first:
    // the channel stands once in a graph (#7553).
    const freed = prior ? await releasePrior(realm, prior) : null;
    if (freed && !freed.ok) return (lines.push(freed.note), done(true));
    if (freed) extra.push(sw().note(freed.note));
    const r = await register();
    if (r.isError) {
      lines.push(refusedWord("register", r, realm));
      return done(true);
    }
    heardHere = holdsStanding(realm, karta, name);
    // The seat id comes from the register answer (standing.ts); without it frames find the seat by graph and address.
    if (heardHere && !standingIdIn(realm)) extra.push(sw().noIdInRegister());
    how = sw().howBeside(ledKey() ?? "");
  } else if (resumed) {
    // A 429 rate_limited of the source is waited out inside the return (#10801, ratelimit.ts).
    const { r, waitS } = await throughRateLimitAnswer(register, move, seat);
    if (!r) return (lines.push(move.stopped() ?? ""), done(true)); // stopped before the register (#7439)
    if (r.isError) return (lines.push(refusedWord("register", r, realm)), done(true));
    heardHere = true;
    socketBefore = true;
    // A return does not republish the record's busy line (#6017): a fresh mark would pass old words as current.
    const word = waitS > 0 ? resumeWords.registerWaited(waitS) : "register";
    how = `${resumed.word}, ${word}`;
  } else if (!take && isParked(realm, karta, name) && returnToStanding(tool("stand"))) {
    // Left the seat and came back: same address, socket reopened, register attributes. If
    // another session turned the address meanwhile, the socket is refused and released —
    // the same call again picks a seat beside (#6706).
    await heardOnReturn(); // no hello — the address may have turned: socket released (leave.ts)
    const stoppedBack = stoppedSince(stopsBefore, keyOf(realm, karta, name)); // the return met the owner's 4001
    if (stoppedBack) {
      lines.push(stoppedBack);
      return done(true);
    }
    if (!holdsStanding(realm, karta, name) && !R.again) {
      R.again = true;
      try {
        return await standOnce(msg);
      } finally {
        R.again = false;
      }
    }
    const r = await register();
    if (r.isError) {
      lines.push(refusedWord("register", r, realm));
      return done(true);
    }
    heardHere = true;
    how = sw().howReturned();
  } else if (!take && (holdsStanding(realm, karta, name) || reopening)) {
    const r = await register();
    if (r.isError) {
      lines.push(refusedWord("register", r, realm));
      return done(true);
    }
    heardHere = true;
    socketBefore = true;
    how = sw().howRegister();
  } else if (!take && listensElsewhere) {
    // Another holder listens and no seat beside was chosen: no signing without hearing (#6706).
    lines.push(sw().otherHolder(mine?.address ?? name));
    return done(true);
  } else {
    const args: Record<string, unknown> = { action: "connect", realm, karta, name };
    Object.assign(args, here("connect"));
    if (typeof a.mute_siblings === "boolean") args.mute_siblings = a.mute_siblings;
    if (sat) args.ttl_seconds = SATELLITE_TTL_S; // a satellite's invitations do not outlive the run (#6001, condition a)
    const addr = heldAddress(realm, prior);
    const connect = () => call(tool("channel"), args);
    // A stop since the call began is the stop guard's (standundo.ts); a 429 wait ends at it.
    const re = await connectInMove(stopsBefore, { realm, karta, name }, connect, async () => {
      const c0 = await connect(); // the holder takes the new socket itself: a clean frame ring
      if (!sat || !c0.isError || !ttlRefused(c0)) return c0;
      // The contour holds the window range; outside it the run still needs the seat, with the default window.
      extra.push(sw().ttlRefused(SATELLITE_TTL_S, short(c0.text, 120)));
      delete args.ttl_seconds;
      return connect();
    });
    const { c, own: ownReopen, taken } = re;
    if (re.note) extra.push(sw().note(re.note));
    if (c.isError && !ownReopen) {
      lines.push(refusedWord("connect", c, realm));
      return done(true);
    }
    const r = await register();
    if (r.isError) {
      const freshClaim = !!basis && !mine && !ownSession && !reopening;
      lines.push(await registerRefused(move, r, realm, taken, prior, addr, freshClaim, !!basis));
      return done(true);
    }
    resetKnocks(realm, karta, name);
    createdHere = !!taken && !mine && !ownSession && !reopening && !prior;
    heardHere = true;
    socketBefore = ownReopen;
    how = ownReopen
      ? sw().howRegister()
      : ownSession
        ? sw().howOwnSession()
        : sw().howConnect(!!mine, listensElsewhere, a.take === true);
    // The seat retaken after a return that found no record: cases may have been lost (#6649).
    if (takeLapsed()) extra.push(sw().note(resumeWords.rejoin()));
    const freed = prior ? await releasePrior(realm, prior) : null;
    if (freed) extra.push(sw().note(provisional.releasedNote(replaces, freed, prior?.name ?? "")));
    priorKept = !!freed && !freed.ok; // the former seat lives: the call reports it, not success
  }
  lines.push(
    sw().head(mine?.address ?? name, karta, realm, how),
    ...nameNotes.map((n) => sw().note(n)),
    ...extra,
    ...(modelKept() ? [sw().modelNotCleared(modelKept() as string)] : []),
  );
  const block = heardHere ? (sat ? satelliteListenWord() : listenBlock(realm)) : null;
  if (block) lines.push(block);
  else lines.push(heardHere ? sw().noSocket() : sw().noWatchdog());

  // 3. hello — proof of holding; fresh only for this call's connect.
  if (!heardHere) lines.push(sw().besideNoDoor());
  else if (beside) lines.push(sw().besideHeard(selfHeard()));
  else if (socketBefore) lines.push(sw().heldAlready());
  else {
    const hello = await awaitHello(4000);
    lines.push(hello ? sw().hello(String(hello.pending ?? 0)) : sw().noHello());
  }
  // The service socket is up but the local one for the watchdog is not — no hearing; say so.
  const localFault = heardHere
    ? (doors().find((d) => d.key === heldKey(realm))?.listenError ?? null)
    : null;
  if (localFault) lines.push(sw().noLocalSocket(localFault));

  // 4. Knock into the human's seat — by the full address from the wire (knock.ts, #4342).
  if (room && !heardHere) {
    lines.push(sw().knockNotHere(room));
  } else if (room) {
    const onBoard = entries.find((e) => e.address === room);
    const roomKarta =
      onBoard?.karta ??
      (typeof a.room_karta === "string" && a.room_karta.trim()
        ? a.room_karta.trim().replace(/^#/, "")
        : null);
    lines.push(
      await knock({ realm, karta, name, room, roomKarta, again: a.repeat_knock === true }),
    );
  }

  // 5. Busyness follows the standing the bridge leads, not the live socket (#5033):
  // also after eviction, while the bridge has the status address.
  if (typeof a.status === "string" && a.status.trim() && !hasStatusAddressFor(realm, karta, name)) {
    lines.push(sw().statusElsewhere(TAKE_PATH()));
  } else if (typeof a.status === "string" && a.status.trim()) {
    const st = await publishStatus(a.status.trim(), realm);
    lines.push(
      st.ok
        ? busyLine(a.status.trim(), realm)
        : sw().statusRefused(short(st.body), st.code === 404 ? ` ${TURNED_GUIDANCE()}` : ""),
    );
  }
  if (!priorKept) provisional.noteStood(auto, realm, karta, name);
  lines.push(...(await standTail(!priorKept && !auto, realm))); // a seating's answer no model reads
  return done(priorKept);
}
