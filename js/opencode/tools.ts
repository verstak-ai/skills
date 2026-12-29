// The "tools" half: a bridge per session, server tools under their own names (#4283).
// The cached list and status do not wait for sign-in; ctx.tool.reload replaces the list in the background.
import { oracleTool } from "../bridge/oracle-tool.ts";
import { method, OPENCODE, PLUGIN, tool as toolName } from "../delivery/index.ts";
import { bbProfile, profileEnv } from "../shared/bb-profile.ts";
import { toParameters } from "../shared/bridge-client.ts";
import { words } from "../shared/lang.ts";
import { latchSessionCapabilities } from "../shared/session-caps.ts";
import { createAdopt } from "./adopt.ts";
import { authDir, buildsLine, findBridge, readCache, slotReady } from "./bridge-io.ts";
import { createChildren } from "./children.ts";
import { listedKind, listInBackground, waitListed } from "./firstlist.ts";
import { type Halted, idleHalf, type SpawnBasis, type ToolsHalf } from "./half.ts";
import { createHandoff } from "./handoff.ts";
import * as holder from "./holder.ts";
import { homeOf, hostEnvOf } from "./host.ts";
import { createKeeper } from "./keep.ts";
import { holdersOf } from "./keepalive.ts";
import { createLauncher } from "./launch.ts";
import { type Closed, leadDoors } from "./leaddoors.ts";
import { launcherSeat } from "./leadframes.ts";
import { createLeads } from "./leads.ts";
import { createLogin } from "./login.ts";
import { takeLostMarker } from "./marker.ts";
import { createModels } from "./models.ts";
import { createMoves } from "./moves.ts";
import { rootProfileRefusal, satelliteLister } from "./narrow-catalog.ts";
import { listedCollabOnly, resolveOracleExecution, sessionCall } from "./oracle-guard.ts";
import type { Context } from "./plugin.ts";
import { type EndEvent, type PutDown } from "./putdown.ts";
import { startReaper } from "./reaper.ts";
import { revokeAsLauncher } from "./release.ts";
import { createRelist } from "./relist.ts";
import { toldAside, wireNotes } from "./replynotes.ts";
import { OwnedSlots, type Reservation } from "./reserve.ts";
import { canonOf, refused, type SeatAnswer, shortOf } from "./rootseat-by.ts";
import { createSeatLife, explicitHeld } from "./rootseat-tools.ts";
import { createRulesBridge } from "./rulesbridge.ts";
import { childWriteRefusal, createRunEnds, declaresAction, readsOnly } from "./runends.ts";
import { asSatellite, STAND_TOOL, standsBy } from "./satellite.ts";
import { inSlot } from "./service.ts";
import { type Slot } from "./slot.ts";
import { createSpawnSlot } from "./spawnslot.ts";
import { statusLines, statusTool } from "./status.ts";

export type Say = (text: string, level: "info" | "warning" | "error") => void;
/* eslint-disable @typescript-eslint/no-explicit-any -- bridge answers come without a schema */

export type { Slot } from "./slot.ts";
export async function setupTools(
  ctx: Context,
  say: Say,
  onChannel: (session: string | null, params: any, child?: boolean) => void,
  rootOf: (sessionID: string) => Promise<string>,
  flushUsage: (session: string) => Promise<void> = async () => {},
  closed: Closed = () => false,
  halted: Halted = async () => null,
  launchBasis: SpawnBasis = async () => undefined,
  claiming: (session: string) => boolean = () => false,
  verifyClaim: (session: string, args: Record<string, unknown>, result: unknown) => void = () => {},
  evidenceFor: (session: string) => unknown = () => undefined,
): Promise<ToolsHalf> {
  const W = words(OPENCODE);
  const P = words(PLUGIN);
  const found = findBridge();
  if (!found.path) {
    say(P.noBridge(found.tried.join(", ")), "error");
    return idleHalf();
  }
  const path = found.path;
  const builds = buildsLine(path, import.meta.url);
  // OpenCode's version, the set's root and a bb launch's own profile (#14720) — once per plugin.
  const profile = bbProfile(homeOf(ctx)?.directory, (m) => say(P.profileUnread(m), "warning"));
  const hostEnv = { ...(await hostEnvOf(ctx)), ...profileEnv(profile) };
  await wireNotes(ctx); // the plugin's own words ride the next tool reply (replynotes.ts)
  const slots = new OwnedSlots(); // a dropped root's slot takes its reservation along (reserve.ts)
  const unasked = new WeakSet<Slot>(); // a root's slot that has not asked for its seat from disk yet
  let spare: Slot | null = null;
  let stopped = false;
  // The human in the browser — one sign-in for all the plugin's bridges (login.ts).
  const login = createLogin(say);
  const { shake, readyFor } = slotReady<Slot>(login);
  // One bridge's slot with its hearing wired (spawnslot.ts); doors defined below are late-bound.
  const spawn = createSpawnSlot({
    path,
    hostEnv,
    say,
    shake,
    stopped: () => stopped,
    relist: (slot) => relists.relist(slot),
    seen: (slot, data) => models.seen(slot, data),
    observe: (slot, kind, data) => seats.observe(slot, kind, data),
    forget: (session) => keeper.forget(session),
    seatLost: (session) => keeper.seatLost(session),
    heard: (session, kind, place) => leads.heard(session, kind, place),
    relay: (session, params, child) => relay(session, params, !!child),
    halted,
  });
  const mv = createMoves(ctx, say);
  const { home, directoryOf, canReturn } = mv;
  const relay = mv.relay(onChannel, say);
  const models = createModels(ctx); // a satellite's seat names its session's model (#7591)
  const runEnds = createRunEnds(); // ended children: a write through a seat is a refusal aloud (#6361)
  // Lead subagents (#6625): the end is an explicit act, the outcome a synthetic message to the parent.
  const endChild = (c: string, out: ((s: string) => void) | null = forget) =>
    runEnds.end(c, slots.get(c)?.satelliteOf, out, leads.released(c), leads.goneWhy(c));
  const leads = createLeads(leadDoors(ctx, say, flushUsage, endChild, slots, closed));
  const keeper = createKeeper({
    say,
    tell: toldAside(say), // no turn: the log and the next tool reply (replynotes.ts)
    slotFor: (root, touch) => slotFor(root, touch),
    ready: readyFor,
    directoryOf,
    exists: canReturn,
    ended: closed,
  });
  // A child of a previous instance has no slot here: nothing to put down (forget is called before setup ends).
  const nothing = () => {};
  const endRun = (s: string, live = true) =>
    live
      ? void flushUsage(s).finally(() => runEnds.end(s, null, forget))
      : runEnds.end(s, null, nothing);
  const children = createChildren({
    slots,
    spawn,
    keeper,
    leads,
    exists: canReturn, // an archived child ended: its seat is not returned to it
    endRun,
    stopped: () => stopped,
  });
  const handoff = createHandoff({ slots, leads, forget }); // a satellite child moved alone (#6695)
  const adopt = createAdopt({
    keeper,
    authDir,
    home,
    back: (e) => children.back(e),
    endKid: (s, of, why) => runEnds.end(s, of, nothing, false, why),
  });
  const seats = createSeatLife({
    stopped: () => stopped,
    closed,
    slots,
    authDir,
    slotFor,
    awaitReady: (slot) => awaitReady(slot),
    callThrough,
    modelOf: (s) => models.of(s),
    claiming,
    resumeDeferred: (slot, root) => keeper.resumeDeferred(slot, root),
    failed: (word) => say(word, "error"),
    stood: (slot) => keeper.stood(slot),
    forgot: (s) => keeper.forget(s),
    held: (s, slot) => onChannel(s, explicitHeld(slot), !!slot.child),
    movedTo: mv.movedTo,
    hand: (_s, slot, to) => holder.handMoved(slot, to, keeper),
  });
  // A previous instance stopped with a holding bridge (or a session moved here): keys to the
  // watchdog, seats back at once, each holding session a word about its own seats (#6626).
  const lost = takeLostMarker(authDir(), home);
  if (lost?.text) say(lost.text, "warning");
  if (lost) adopt.take(lost.entries);
  // A stopped instance takes no markers: a deferred move adoption would take the next instance's marker.
  const adoptNow = () => void (stopped || adopt.now());

  /**
   * A root session's bridge: the load's spare first, then its own; a dead one is replaced.
   * touch=false — the watchdog's look, not a call: the idle time is not refreshed.
   */
  async function slotFor(sessionID: string, touch = true): Promise<Slot> {
    seats.guard(sessionID);
    const root = await rootOf(sessionID);
    if (root !== sessionID) return slotOf(sessionID, root, touch, null);
    // One owner per root across the process (#11463): reserved before any other wait (reserve.ts).
    const own = (r: Reservation) => slotOf(sessionID, root, touch, r);
    return holder.rootSlot(root, slots, home, own, touch).then((s) => (seats.guard(sessionID), s));
  }
  async function slotOf(sessionID: string, root: string, touch: boolean, r: Reservation | null) {
    // A child that stood as its own satellite goes by its own bridge (#5154); the root's is read-only to it (#6550 item 2).
    if (root !== sessionID && !slots.has(sessionID)) {
      adopt.now(); // a previous instance's marker laid after our load (adopt.ts)
      await children.settled(sessionID);
    }
    seats.guard(sessionID);
    const own = root !== sessionID ? slots.get(sessionID) : undefined;
    if (own) {
      // A dead child bridge is replaced by its own, not by the root's.
      const live = own.bridge.failure ? children.childSlot(sessionID) : own;
      if (touch) live.lastCall = Date.now();
      return live;
    }
    // The root moved away — a child without its own bridge does not raise the root's here (#8991).
    mv.guard(root, sessionID);
    // A child moved to another directory (#6695): decided on every call, not by slot.
    const far = root !== sessionID && !slots.get(root)?.place ? await mv.farRoot(root) : null;
    seats.guard(sessionID);
    if (far && far !== "foreign") return far;
    const dead = slots.get(root)?.bridge.failure ? slots.get(root) : undefined;
    if (dead) slots.delete(root);
    let slot = slots.get(root);
    if (!slot) {
      slot = spare && !spare.bridge.failure ? spare : spawn();
      spare = null;
      slot.session = root;
      if (slot.listedProfile) latchSessionCapabilities(root, slot.listedProfile, authDir());
      // The dead bridge's directory and seat key pass to its replacement: the return goes by key.
      slot.dir = dead?.dir ?? slot.dir;
      slot.key = dead?.key ?? slot.key;
      slots.set(root, slot);
      holder.owned(slot, slots);
      unasked.add(slot);
    }
    const s = slot;
    if (r) await holder.ownerSet(r, s, slots, unasked.has(s)); // the root's owner (reserve.ts)
    // Claims bind session identity without returning an old place; ordinary roots return by directory, archived ones not (#11657).
    if (far !== "foreign" && !seats.reader(root) && unasked.delete(s) && !closed(root)) {
      s.resume = (
        claiming(root)
          ? awaitReady(s).then(() => s.bridge.request(method("resume"), { session: root }))
          : keeper.resume(s, root)
      ).finally(() => (s.resume = null));
      holder.claimResume(root, s, slots);
    }
    if (touch) slot.lastCall = Date.now();
    return slot;
  }
  // A silent session's bridge without a standing does not live forever: `opencode run` breeds sessions (reaper.ts).
  const reap = startReaper(
    slots,
    { get: () => spare, set: (s) => (spare = s) },
    () => state.serverSeen,
  );
  const state = {
    listed: readCache(homeOf(ctx)?.directory ?? process.cwd()) ?? ([] as any[]),
    source: W.fromCache(),
    askedAt: 0, // when the catalog's list was asked (bridge-io.ts applyList)
    serverSeen: false,
  };
  const [reload, live] = [() => ctx.tool.reload(), () => !stopped];
  // The satellite listing a narrow landing merges under the root's own (narrow-catalog.ts, #13267).
  const sat = satelliteLister({ spawn, ready: (slot) => awaitReady(slot), stopped: () => stopped });
  // Relisting and this instance's one publish queue (relist.ts, #12111).
  const relists = createRelist({
    slots,
    spare: () => spare,
    rootOf,
    state,
    reload,
    say,
    live,
    satellite: sat,
  });
  const statusText = (): string =>
    statusLines(path, builds, login, state, slots.size, spare ? 1 : 0);
  await ctx.tool.transform((editor) => {
    editor.add(statusTool(statusText));
    const has = (k: string) => state.listed.some((t) => t.name === toolName(k));
    const listed = has("collab") && !has("oracle") ? [...state.listed, oracleTool()] : state.listed;
    for (const t of listed) {
      const name = String(t.name);
      const asks = declaresAction(t.inputSchema); // "?" is help only for a tool with action
      editor.add({
        name,
        description: String(t.description ?? ""),
        input: toParameters(t.inputSchema),
        async execute(input, tool) {
          if (!readsOnly(name, input ?? {}, asks)) await flushUsage(String(tool.sessionID));
          return seats.explicit(String(tool.sessionID), name, input ?? {}, async () => {
            const caller = String(tool.sessionID);
            await children.settled(caller); // a marker's child: its slot is still coming up
            const root = await rootOf(caller);
            const rootDir = async (): Promise<string | null> =>
              slots.get(root)?.dir ?? (await directoryOf(root));
            // The calling session's own profile judges the call BEFORE any handling with a
            // side effect (#13267) — no launcher's release, no adopted word, no bridge: the
            // refusal is the call's whole effect. Standing is never refused: it is how a
            // child raises its own satellite. Never the shared catalog — the root session's
            // own profile (narrow-catalog.ts); a child with its own slot goes to its own bridge.
            if (name !== STAND_TOOL && (root === caller || !slots.get(caller))) {
              const own = slots.get(root);
              const refusal = await rootProfileRefusal(name, root, rootDir, authDir(), {
                profile: () => own?.listedProfile,
                listed: state.listed,
                refresh: () => relists.reprofiled(own),
              });
              if (refusal) throw new Error(refusal);
            }
            // The launcher's revoke of its lead's seat ends the child, then goes to the platform
            // by the launcher's bridge (#6625, #7505); a child ended by a move is answered here (adopt.ts).
            const freed = await leads.release(caller, name, input ?? {}, (realm) =>
              slotFor(caller).then(
                (slot) => canonOf(slot, realm),
                () => realm,
              ),
            );
            if (freed)
              return {
                content: await revokeAsLauncher(freed, input ?? {}, async (args) => {
                  const slot = await slotFor(caller);
                  slot.busy++;
                  try {
                    return await callThrough(slot, name, args, caller);
                  } finally {
                    slot.busy--;
                  }
                }),
              };
            const word = adopt.revoked(name, input ?? {});
            if (word) return { content: word };
            runEnds.guard(caller, name, input ?? {}, asks); // not through the root's bridge (#6361)
            const initial = await slotFor(caller);
            const resolved = await resolveOracleExecution({
              root,
              caller,
              agent: String(tool.agent ?? ""),
              name,
              slot: initial,
              rootSlot: slots.get(root),
              rootDir,
              auth: authDir(),
              hasOracleListed: has("oracle"),
              children,
            });
            if (resolved.refusal) return { content: resolved.refusal };
            const slot = resolved.slot;
            // A child through the root's bridge only reads; it stands by its own satellite in callThrough (#6550 item 2).
            if (slot.session !== caller && !standsBy(name, input ?? {})) {
              const no = childWriteRefusal(slot.place?.name ?? null, name, input ?? {}, asks);
              if (no) throw new Error(no);
            }
            // A call in flight keeps the bridge from the reaper; idle time counts from the call's end.
            slot.busy++;
            try {
              return await callThrough(slot, name, input, String(tool.sessionID));
            } finally {
              slot.busy--;
              slot.lastCall = Date.now();
            }
          });
        },
      });
    }
  });
  /** The slot's handshake raced against the sign-in: the call does not wait for the human, the address is the answer. */
  const awaitReady = (slot: Slot): Promise<void> => login.race(() => readyFor(slot));
  const rules = createRulesBridge({ slots, slotFor, awaitReady, rootOf, directoryOf, closed });
  /** One tool call through the slot's bridge. */
  async function callThrough(
    slot: Slot,
    name: string,
    input: any,
    sessionID: string,
    service = false, // the launch line is a service move, not the agent's work (#6510)
  ): Promise<SeatAnswer> {
    await awaitReady(slot);
    if (slot.resume) await slot.resume; // the seat is returning from disk — do not take it twice
    seats.guard(sessionID, service, name, input ?? {}); // created archived: reads only (#11657)
    // No ceiling: the v2 execute context carries no abort signal.
    const args: Record<string, unknown> = { ...(input ?? {}) };
    // The launch's refusals are the agent's call's result (isError), never a throw that ends its
    // turn (#13942); the launch line's own service move fails by the throw its prompt hook reads.
    let held: string | undefined;
    try {
      const [on, short] = [() => !!slot.holding, (realm: string) => shortOf(slot, realm)];
      held = await launchBasis(sessionID, name, args, on, short, listedCollabOnly(state.listed));
    } catch (e) {
      if (service) throw e;
      return refused(e);
    }
    if (held) return { content: held };
    const kept = await holder.keptStand(name, slot, sessionID, args, slots); // no register (#11463)
    if (kept) return { content: kept };
    // One seat per bridge: a child standing by its own call gets its own bridge (#5154).
    if (standsBy(name, args) && slot.session !== sessionID) {
      // The parent's seat is unknown — a refusal (#6550 item 2).
      if (!slot.place)
        throw new Error(
          (await mv.farRefusal(slot.session)) ?? childWriteRefusal(null, name, args, false) ?? "",
        );
      slot = children.childSlot(sessionID, slot);
      await awaitReady(slot); // a fresh child bridge may ask for a sign-in too
      seats.guard(sessionID, service);
    }
    const busy = name === STAND_TOOL && asSatellite(args, slot.satelliteOf, !!slot.place);
    if (name === STAND_TOOL) await models.name(args, sessionID, slot);
    // The bridge runs in OpenCode's cwd: stand and oracle take the session's directory (#5108, #13137).
    const params = await sessionCall(name, args, sessionID, slot, directoryOf, evidenceFor);
    await rules.carry(slot, sessionID);
    seats.guard(sessionID, service);
    const epoch = seats.epoch(sessionID);
    // The dispatched call is live-turn evidence even without its execution.started here (#1237):
    // the leave said in it waits for the turn's end. A service move is no agent's work (#6510).
    if (!service && slot.child && slot.satelliteOf && slot.session === sessionID)
      leads.dispatched(sessionID, name, args);
    const result = await slot.bridge.request("tools/call", params, { service });
    relists.afterCall(slot); // a change kept pending while no root bridge stood
    // The launch's receipt refused is this call's result, never a throw out of the tool (#13942).
    try {
      verifyClaim(sessionID, args, result);
    } catch (e) {
      return refused(e);
    }
    if (slot.session === sessionID && holder.foreign(slot, slots))
      return holder.foreignAnswer(result, name);
    const signed = standsBy(name, args) && !busy;
    const out = seats.answer(slot, name, result, service, signed, sessionID, epoch);
    if (standsBy(name, args)) runEnds.clear(sessionID); // stood again — writes go by its own bridge
    // A child stood by its own bridge is a lead; leaving by the outcome is its end (#6625).
    if (slot.child && slot.satelliteOf && slot.session === sessionID)
      leads.called(sessionID, name, args, slot.place);
    return out;
  }
  const cold = !state.listed.length;
  if (!cold) say(W.cached(state.listed.length), "info");
  let missed = false;
  const firstListed = listInBackground({
    spawn,
    shake,
    spare: { get: () => spare, set: (s) => (spare = s) },
    stopped: () => stopped,
    state,
    landed: relists.landed,
    say,
    missed: () => (missed = true),
  });
  // The launch line with a case (launch.ts): the same call as execute, with its busy count.
  const launcher = createLauncher<Slot>({
    rootOf,
    childSlot(sessionID, root) {
      if (!slots.get(root)?.place)
        throw new Error(childWriteRefusal(null, STAND_TOOL, {}, false) ?? "");
      return children.childSlot(sessionID, slots.get(root)); // no root seat — a refusal (#6550 item 2)
    },
    call: (slot, name, args, sessionID) =>
      inSlot(slot, async () => (await callThrough(slot, name, args, sessionID, true)).content),
  });
  function forget(session: string, word: PutDown | null = null, event?: EndEvent): void {
    runEnds.clear(session); // a deleted session takes its run-end mark along
    launcher.forget(session);
    keeper.forget(session);
    seats.forget(session, word, event);
  }
  // Await a cold list before resuming seats, so the plugin can install its archive guard.
  if (cold) await waitListed(firstListed, () => login.pending || missed);
  if (lost) void keeper.resumeLost(lost.entries, lost.wordFor);
  return {
    launch: launcher.launch,
    ...seats.half,
    bridgeOf: (s) => holder.bridgeOf(s, slots), // a moved root's — its holder's (#11463)
    rulesBridge: rules.door,
    forget(s, event) {
      seats.cancel(s);
      forget(s, "end", event); // a deleted or archived session is the agent's end (#7493, #11476)
      runEnds.clear(s, true); // no session — no final mark either
    },
    archived: (s, how) => seats.hold(s, how), // closed, reads only or live (archive.ts)
    onEvent: (ev) => [models, leads].forEach((x) => x.onEvent(ev)),
    leadOf: (s) => leads.nameOf(s),
    ended: (s) => leads.ended(s),
    launcherOf: (s) => launcherSeat(leads.upOf(s), slots, slots.get(s)?.satelliteOf?.name),
    holders: () => holdersOf(slots.values()),
    owns: (s) => slots.has(s),
    held: (r) => [slots.get(r)].find((x) => x?.holding && x.place && !x.bridge.failure) ?? null,
    adopt: adoptNow,
    // A satellite child moved alone goes as its own satellite to the new folder (handoff.ts, #6695).
    moved: (s, to) =>
      handoff(s, to, home) ||
      mv.moved({ say, slots, rootOf, forget, slotFor, adopt: adoptNow }, s, to),
    children: () =>
      [...slots.values()].flatMap((x) => (x.child && x.holding && x.session ? [x.session] : [])),
    halt(child) {
      const slot = slots.get(child);
      if (!slot?.child || !slot.holding) return;
      slot.holding = false;
      keeper.forget(child);
      // A lead ends as by the launcher's revoke — its bridge takes the seat off; any other child's bridge goes down with it.
      if (!(slot.satelliteOf && leads.heard(child, "stopped", slot.place))) forget(child);
    },
    collabOnly: () => listedCollabOnly(state.listed),
    profileOf: (s) => slots.get(s)?.listedProfile,
    listed: firstListed.then(() => listedKind(state.serverSeen, state.listed)),
    async stop() {
      stopped = true;
      reap();
      keeper.stop();
      await children.pause(); // a reload is not a child's end (#6625): its seat and cases wait
      const left = seats.stopSlots(home, spare);
      spare = null;
      await seats.awayed();
      return left; // to the directory's twin — wake this spelling's instance (twins.ts)
    },
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
