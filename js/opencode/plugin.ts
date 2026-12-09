// OpenCode 2 door (graph @nks/nks-dev, #4266, #4283): the server holds many sessions,
// each root with its own bridge and standing.
//
//   • tools    — a bridge child process per root session (and per child session that
//                stood by its own call, node #5154), each server tool under its own name (tools.ts);
//   • channel  — frames of the standing the session's bridge holds enter it as a prompt (channel.ts);
//   • commands — every installed delivery skill with `slash: true` becomes a «/» command (commands.ts).
//
// Plugin surface of OpenCode 2: a module whose default export is an OBJECT {id, setup(ctx)};
// it needs no imports — the @opencode/plugin types are erased by the build.
import type { Plugin } from "@opencode/plugin";

import { OPENCODE, PLUGIN, PRODUCT } from "../delivery/index.ts";
import { markFrame } from "../shared/frame-text.ts";
import { words } from "../shared/lang.ts";
import { createArchive } from "./archive.ts";
import { authDir } from "./bridge-io.ts";
import { setupChannel } from "./channel.ts";
import { setupCommands } from "./commands.ts";
import { createCompaction } from "./compaction.ts";
import { setupContextGate } from "./context-gate.ts";
import { directWord, standDirect } from "./direct.ts";
import { idleHalf, type Listed } from "./half.ts";
import { createHalts } from "./halts.ts";
import { createHookContext } from "./hook-context.ts";
import { homeOf } from "./host.ts";
import { createKeepAlive, keepaliveTitle } from "./keepalive.ts";
import { teller } from "./leaddoors.ts";
import { channelEnds } from "./leadends.ts";
import { leadsOf } from "./leadframes.ts";
import { guardMcpEntries } from "./mcp-entries.ts";
import { armCompaction, sliceBy } from "./mindslice.ts";
import { annotate } from "./notice.ts";
import { createOnboardStart } from "./onboardstart.ts";
import { createPulseFeed } from "./pulse.ts";
import type { EndEvent } from "./putdown.ts";
import { setupQuestionGuard } from "./questions.ts";
import { quietCalls } from "./quiet-calls.ts";
import { toldAside } from "./replynotes.ts";
import { createRites } from "./rites.ts";
import { createRootSeats } from "./rootseat.ts";
import { startWords, watchCover } from "./rootseat-start.ts";
import { createRoots } from "./sessionroots.ts";
import { setupSkillReads } from "./skillread.ts";
import { createSpawnStarts } from "./spawned-for.ts";
import * as st from "./stopturn.ts";
import { type Say, setupTools } from "./tools.ts";
import { createTurnEnds } from "./turnend.ts";
import { createTwins, sweepAll } from "./twins.ts";
import { createUsageFeed } from "./usage.ts";
import { createWaits } from "./waits.ts";
export type Context = Plugin.Context;
/** How often an instance looks for its children under a stop it was not told of (another server, a reload). */
const SWEEP_MS = 5_000;
/** The refusal of an order's stop when the channel half (the interrupt) did not come up. */
const CHANNEL_DOWN = "channel_down";
const nothing = (): void => {};
/* eslint-disable @typescript-eslint/no-explicit-any -- SDK events and answers without a schema */
async function setup(ctx: Context): Promise<() => Promise<void>> {
  // A guard registration failure must fail loading, not silently allow questions.
  await setupQuestionGuard(ctx);
  const W = words(OPENCODE);
  // A server plugin has no toast: a word to the human is the service's stderr (channel.ts prompts the agent).
  const say: Say = (text, level) => {
    process.stderr.write(`[${PRODUCT}${level === "info" ? "" : "/" + level}] ${text}\n`);
  };

  // Root sessions, their parents and when each was seen (sessionroots.ts).
  const { roots, seen, parents, rootOf, freshestRoot } = createRoots(ctx);
  const createdHere = new Set<string>();
  const spawnStarts = createSpawnStarts(
    (sessionID) => ctx.session.context({ sessionID } as any),
    (word) => say(word, "error"),
  );
  // Each half under its own try: a failed one takes neither the other nor the plugin's load.
  let onChannel: (session: string | null, params: unknown, child?: boolean) => void = () => {};
  let ch: ReturnType<typeof setupChannel> | null = null;
  let cancelContext = nothing;
  let cancelCompaction = nothing;
  // The session's word on its turn goes to the bridge of its own seat (pulse.ts, #7529).
  const pulse = createPulseFeed({
    bridgeOf: (s) => half.bridgeOf(s),
    overflow: (s, n) => say(W.pulseOverflow(s, n), "warning"),
  });
  // The session rituals by the repository's cover: start word, memory guard, push and merge (rites.ts).
  const rites = createRites(ctx);
  // A frame's turn that left its word in the console is woken once (turnend.ts, #9342) — unless
  // the cover's rituals field leaves `turn` out.
  const turns = createTurnEnds(ctx, {
    skip: (s) => parents.has(s) || (roots.has(s) && roots.get(s) !== s) || closed(s),
    on: (s) => rites.turnOn(s),
    say: (text) => say(text, "warning"),
  });
  try {
    // The owner's stop goes by seats (#7440): every instance of the process takes its children's seats down.
    // Lead subagents — by the tools half, which comes up after the channel (#7505).
    const c0 = setupChannel(
      ctx,
      say,
      freshestRoot,
      parents,
      () => {
        cancelContext();
        sweepAll();
      },
      leadsOf(() => half),
      (s, inbox, _delivery, text) => {
        pulse.prompted(s, inbox);
        turns.laid(s, inbox, text);
      },
    );
    ch = c0;
    // A stale call that asks nothing of the session wakes no turn (quiet-calls.ts).
    onChannel = (s, p: any, c) =>
      c0.onEvent(s, p?.data ? { ...p, data: quietCalls(p.data, !!s && spawnStarts.has(s)) } : p, c);
  } catch (e) {
    say(W.channelDown((e as Error).message), "error");
  }

  let half = idleHalf();
  // One look for every word laid into a session past the channel — a lead's outcome, a waiting
  // child's word (teller): an ended lead or a stopped session gets none, its live ancestor does
  // (#7505). The stops are read from the channel's registry and records (halts.ts), never written.
  const stops = createHalts((s) => parents.get(s), authDir, nothing, nothing);
  const ends = channelEnds(authDir, say);
  const closed = (s: string): boolean => ends.has(s) || half.ended(s) || stops.halted(s);
  // Usage comes up after the tools (it needs the session's bridge); a subagent's end flushes it first.
  let flushUsage = (_s: string): Promise<void> => Promise.resolve();
  // A seat taken or returned gets the session's last word on its turn at once (pulse.ts, #7529).
  const heard = (s: string | null, p: any, c?: boolean): void => {
    onChannel(s, p, c);
    const kind: unknown = p?.data?.kind;
    if (
      s &&
      (kind === "held" ||
        kind === "attached" ||
        kind === "resumed" ||
        p?.data?.frame?.type === "hello")
    )
      st.seated(s, pulse.seated, () => half.bridgeOf(s));
  };
  // The parallel MCP entries go only once this plugin's bridge answered (#11646).
  let listed = (_up: Promise<Listed>): void => {};
  const up = new Promise<Listed>((r) => (listed = (p) => void p.then(r, () => r("none"))));
  try {
    await guardMcpEntries(ctx, say, up).catch((e: Error) => say(e.message, "error"));
    half = await setupTools(
      ctx,
      say,
      heard,
      // Every session's bridge is found by its root, so the archive verdict is read first: a
      // session archived before this instance heard of it — a cold child — raises no bridge and
      // stands no satellite; the half's guards then refuse it (archive.ts vet, #11476).
      async (s) => (await archive.vet(s), rootOf(s)),
      (s) => flushUsage(s),
      closed,
      // No channel half — no interrupt: the order's stop is refused, not reported executed.
      (s, signal) => (ch ? ch.halted(s, signal) : Promise.resolve(CHANNEL_DOWN)),
      (s, name, args, holding) => spawnStarts.apply(s, name, args, holding),
      (s) => spawnStarts.has(s),
      (s, args, result) => spawnStarts.verify(s, args, result),
    );
    await standDirect(ctx);
  } catch (e) {
    say(words(PLUGIN).notRaised((e as Error).message), "error");
  }
  listed(half.listed);

  // An archived session is ended (archive.ts, #11476): never seated, its end reported.
  const archive = createArchive(ctx, {
    end: (s, still) => ended(s, "session_closed", still),
    hold: (s, how) => half.archived(s, how),
    revive: (s) => {
      ch?.revived(s);
      rootSeats.revive(s);
    },
  });
  // A root of an aligned project seats itself by the cover of its directory (rootseat.ts).
  const rootSeats = createRootSeats({
    directoryOf: (s) => archive.directoryOf(s),
    halted: (s) => !ch || closed(s),
    seat: (s, realm, karta, cancelled) => half.seatRoot(s, realm, karta, cancelled),
    role: (s) => spawnStarts.karta(s),
    cancel: (s) => half.cancelSeat(s),
    release: (s) => half.releaseSeat(s),
    finished: (s) => {
      if (!spawnStarts.has(s)) half.finishSeat(s);
    },
    tell: toldAside(say), // seated past the term: the next tool reply, no turn (replynotes.ts)
    steer: (s, text) => teller(ctx, say, closed)(s, text, false),
  });
  // A root waiting for its cover's alignment looks at the cover after a tool call of its own or its child's.
  await watchCover(ctx, rootSeats, say, rootOf);

  const onboard = createOnboardStart(
    ctx,
    (s) => parents.has(s) || (roots.has(s) && roots.get(s) !== s),
    closed,
  );
  const started = startWords(rootSeats, (s) => onboard.prompt(s), closed);
  // The human's rules by the session's own bridge (mindslice.ts, #9817); no seat — none.
  // A satellite has no settings tools (#12111): its rules go by the root's bridge (#8223); no root
  // bridge — no slice this turn and one line, never a failing read the strict hook would retry.
  const rulesOf = (s: string, strict = false): Promise<string> | null => {
    if (!half.satellite(s)) {
      const bridge = half.bridgeOf(s);
      return bridge ? sliceBy(bridge, { strict, dir: archive.directoryOf(s) }) : null;
    }
    return rootOf(s).then((root) => {
      const bridge = root !== s ? half.bridgeOf(root) : null;
      if (bridge) return sliceBy(bridge, { strict, dir: archive.directoryOf(s) });
      say(W.satelliteNoSlice(s), "info");
      return "";
    });
  };
  const hookContext = createHookContext(closed);
  cancelContext = () => {
    hookContext.sweep();
    cancelCompaction();
  };
  try {
    await rites.wire();
    await turns.wire();
  } catch (e) {
    say(W.ritesDown((e as Error).message), "error");
  }
  // The launch line with a case (launch.ts): the prompt hook waits for the standing and the entry.
  // A root's first prompt waits for its seating, bounded (rootseat.ts), before the model's request.
  try {
    await ctx.session.hook("prompt", async (p) => {
      const sid = String(p.sessionID);
      // A channel prompt, by its metadata, kept in memory and on disk (stopturn.ts).
      const unkept = st.admitted(sid, String(p.messageID), p.metadata);
      if (unkept) say(W.haltUnwritten(sid, unkept), "warning");
      const ready = hookContext.prepare(sid, String(p.messageID));
      ready.put(commands.word(sid, p.metadata));
      turns.prompt(sid, p.prompt.text);
      const root = (await rootOf(sid)) === sid;
      try {
        const launch = await spawnStarts.prompt(sid, p.prompt.text, String(p.messageID));
        const word = await half.launch(sid, launch);
        ready.put(word);
        const rite = root && !closed(sid) ? await rites.word(sid) : null;
        ready.put(rite);
        const start = root ? await spawnStarts.start(sid, () => started(sid)) : [];
        spawnStarts.guard(sid);
        for (const w of start) ready.put(w);
        // Raised for an invite: the case it was taken for, by the delivery, not the brief (#10043).
        ready.put(spawnStarts.taken(sid));
        // A service seating's stand was not read by the model; its rules go beside it.
        if (start.length && createdHere.has(sid)) ready.put(await (rulesOf(sid) ?? null));
        spawnStarts.guard(sid);
        if (root) await st.personSaid(p, launch, closed(sid), half.bridgeOf(sid), ready.ride);
      } catch (e) {
        spawnStarts.failed(sid);
        await spawnStarts.cleanup(sid, () => half.releaseSeat(sid));
        if (root) half.finishSeat(sid);
        throw e;
      }
    });
  } catch (e) {
    say(W.launchDown((e as Error).message), "error");
  }

  // A compacted session with a seat keeps its role: the summary's order, one word in the next request (compaction.ts).
  const compaction = createCompaction({
    placeOf: (s) => half.held(s)?.place ?? null,
    closed,
    slice: (s) => rulesOf(s, true),
    say,
  });
  cancelCompaction = () => compaction.sweep();
  // OpenCode's «completed» at the end of a lead subagent's turn — a word to the model that it is a turn (notice.ts).
  // A turn of a stopped session reads the stop word here, not from its inbox (#7585).
  try {
    for (const hook of ["context", "compaction"] as const)
      await ctx.session.hook(hook, async (req) => {
        const sid = String(req.sessionID);
        // A channel word queued before the stop opens no turn of the stopped session, nor the
        // compaction it would trigger before its turn's request (stopturn.ts).
        if (stops.halted(sid) && st.channelTurn(sid, req.messages)) throw Error(W.haltedTurn(sid));
        if (hook === "context" && !stops.halted(sid)) st.turnStarted(sid, req.messages);
        annotate(req, (s) => half.leadOf(s));
        if (hook === "compaction") {
          await armCompaction(half.bridgeOf(sid));
          hookContext.compact(sid);
          compaction.instruct(req);
        } else await compaction.tell(req);
        if (hook === "context") {
          try {
            spawnStarts.guard(sid);
          } catch (e) {
            await spawnStarts.cleanup(sid, () => half.releaseSeat(sid));
            throw e;
          }
          if (spawnStarts.has(sid)) half.finishSeat(sid);
          const ready = hookContext.take(sid, req.messages);
          const direct = directWord(req.tools);
          // A word laid by two prompts of one request goes into it once (#9654).
          for (const text of new Set(direct ? [...ready.words, direct] : ready.words))
            req.system.push({ type: "text", text });
          spawnStarts.delivered(sid, ready.words);
          // Counts wake no turn; take them only when their own root actually requests a model.
          if (ready.ride)
            ch?.ride(sid, (counts) => req.system.push({ type: "text", text: markFrame(counts) }));
        }
        const stop = hook === "context" ? ch?.stopWord(String(req.sessionID)) : null;
        if (stop) req.system.push({ type: "text", text: stop });
      });
  } catch (e) {
    say(W.noticeDown((e as Error).message), "error");
  }

  let commands: Awaited<ReturnType<typeof setupCommands>> = {
    refresh: async () => {},
    word: () => null,
    forget: nothing,
    stop: nothing,
  };
  try {
    commands = await setupCommands(ctx, say);
  } catch (e) {
    say(W.commandsDown((e as Error).message), "error");
  }

  // Files of a delivery skill outside the working copy are read without an ask (skillread.ts, #6847).
  try {
    if (!(await setupSkillReads(ctx))) say(W.noPermissionHooks(), "warning");
  } catch (e) {
    say(W.skillReadsDown((e as Error).message), "error");
  }

  // Usage goes into the attrs of the session's own seat (usage.ts, #6401).
  const usage = createUsageFeed({
    listModels: () => (ctx as any).model.list(),
    bridgeOf: (s) => half.bridgeOf(s),
  });
  flushUsage = (s) => usage.flush(s);
  await setupContextGate(ctx, { bridgeOf: (s) => half.bridgeOf(s), flush: flushUsage });
  // A directory unloads after 60 min without durable events — a held seat keeps it (keepalive.ts).
  const keepalive = createKeepAlive(ctx, {
    holders: () => half.holders(),
    owns: (s) => half.owns(s),
    say: (t, level) => say(t, level ?? "warning"),
  });
  // A child waiting on a permission or interrupted not by a cancel — a word to the parent (waits.ts),
  // told once per process across deliveries (#6815 item 7).
  const waits = createWaits(ctx, {
    tell: teller(ctx, say, closed),
    isLead: (s) => half.leadOf(s) !== null,
  });
  /** The session ended — deleted, or archived (#11476): everything of it goes, its end to the server. */
  // `still` — the end still stands when the last usage snapshot is answered: an archived session
  // taken out of the archive meanwhile is live again (archive.ts revives it), its end is dropped.
  function ended(id: string, event: EndEvent, still = () => true): void {
    for (const x of [hookContext, spawnStarts, commands, pulse, turns, compaction, rootSeats])
      x.forget(id);
    for (const x of [onboard, rites]) x.forget(id);
    for (const m of [roots, seen, createdHere, parents]) m.delete(id);
    st.forgetTurns(id);
    ch?.gone(id);
    void usage.flush(id).finally(() => {
      if (!still()) return;
      usage.forget(id);
      half.forget(id, event);
    });
  }
  const controller = new AbortController();
  void (async () => {
    try {
      for await (const event of ctx.event.subscribe({ signal: controller.signal })) {
        const ev: any = event;
        const id: string | undefined = ev?.data?.sessionID;
        half.onEvent(ev); // a lead subagent's turn, text and deletion (leads.ts)
        keepalive.onEvent(ev);
        waits.onEvent(ev);
        pulse.onEvent(ev);
        compaction.onEvent(ev);
        turns.onEvent(ev);
        const unkept = st.turnEnded(ev, (s) => stops.halted(s)); // a live turn's channel message is used (stopturn.ts)
        if (id && unkept) say(W.haltUnwritten(id, unkept), "warning");
        archive.onEvent(ev); // archived — ended, out of the archive — live again (archive.ts)
        switch (ev?.type) {
          case "session.compaction.failed":
            if (id) hookContext.failed(id);
            break;
          case "session.deleted":
            if (!id) break;
            archive.forget(id);
            ended(id, "session_deleted");
            break;
          case "session.created": {
            // data.parentID is the parent, not the root: a grandchild takes its parent's root.
            if (!id) break;
            if (ev.data?.title === keepaliveTitle()) break; // the keepalive service session is no activity
            createdHere.add(id);
            const parent = ev.data?.parentID;
            if (typeof parent === "string") {
              parents.set(id, parent);
              void rootOf(parent).then((root) => {
                roots.set(id, root);
                seen.set(root, Date.now());
              });
            } else {
              void rootOf(id);
              // Creation is not a model request (#7972): only the prompt hook seats a root.
            }
            break;
          }
          // Moved to another folder (#6550 item 3): the seat goes to the instance of its new location.
          case "session.moved": {
            const loc = ev.data?.location;
            const to =
              typeof loc?.directory === "string"
                ? { directory: loc.directory, workspace: loc.workspaceID ?? null }
                : null;
            if (!id) break;
            hookContext.moved(id);
            commands.forget(id);
            half.moved(id, to);
            // A wait for the old folder's cover ends with the move, and comes back with the session.
            rootSeats.moved(
              id,
              to && to.directory === homeOf(ctx)?.directory ? to.directory : null,
            );
            break;
          }
          case "skill.updated":
            void commands.refresh();
            break;
          case "session.inbox.delivered":
          case "session.inbox.cancelled":
            if (id && typeof ev.data?.inboxID === "string") ch?.taken(id, ev.data.inboxID, ev.type);
            break;
          case "session.idle":
            if (id) ch?.taken(id);
            break;
          // Whether a turn is busy — the attention tact waits for its end (channel.ts, #6569); retry is a turn too.
          case "session.status":
            if (id && typeof ev.data?.status?.type === "string")
              ch?.status(id, ev.data.status.type !== "idle");
            break;
          // A turn's end is not a subagent's end (#6625): only a pending usage snapshot here.
          case "session.execution.succeeded":
          case "session.execution.failed":
            if (id) void usage.flush(id);
            break;
          default:
            usage.onEvent(ev);
        }
      }
    } catch {
      /* the event stream closed with the plugin */
    }
  })();

  // A child holding a seat under a stopped session (the stop on disk, halts.ts) — another instance's,
  // another server's, or before a reload — goes down as by its own 4001: its turn cut, its seat taken off.
  async function sweep(): Promise<void> {
    hookContext.sweep();
    cancelCompaction();
    for (const s of half.children()) {
      if (!parents.has(s)) await rootOf(s); // the parent chain of a child this instance has not walked yet
      if (ch?.halt(s)) half.halt(s);
    }
    // A descendant without a seat here — its satellite taken down by an earlier stop — is cut by
    // each new stop over its chain all the same (#7440 item 2).
    for (const s of parents.keys()) ch?.halt(s);
  }
  const sweeper = setInterval(() => void sweep(), SWEEP_MS);
  sweeper.unref?.();

  // An instance of another spelling of the same directory wakes this one unloaded with a seat (twins.ts).
  const twins = createTwins(ctx, homeOf(ctx), {
    say,
    holds: (r) => half.held(r),
    holders: () => half.holders(),
    adopt: () => half.adopt(),
    sweep: () => void sweep(),
  });

  // The stop waits for the subagents' bridges to pause (children.ts): a reload is not their end.
  return async () => {
    hookContext.stop();
    commands.stop();
    rootSeats.stop();
    clearInterval(sweeper);
    twins.leave();
    controller.abort();
    keepalive.stop();
    waits.stop();
    usage.stop();
    pulse.stop();
    ch?.stop();
    twins.left((await half.stop()) || []);
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
export default { id: PRODUCT, setup };
