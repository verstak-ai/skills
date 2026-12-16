// The delivery's ear inside a dsh (DeepSeek Harness) session — a Cordis bundle entry
// applied as `apply(ctx)` (graph @nks/nks-dev, node #10776). No bridge and no tools of
// its own: the machine bridge holds the standing, and the ear turns frames addressed to
// the seat into messages of the live session (hearing.ts) — into its running turn (steer.ts); the session's first
// agent gets the start word in its system prompt (start.ts, #10921) and its seat by the cover
// before the first model request (rootseat.ts, #11076); a compacted session
// gets its role back (compaction.ts); a shell call that pushed or merged gets its lines as a
// turn (rites.ts, #11071); a frame's turn that lost its word in the console gets the wake word as
// a log line, opening no turn (turnend.ts, #11362); in headless a task holds the root's idle for
// frames (hold.ts, #11071); a disposed session hears nothing more.
/* eslint-disable @typescript-eslint/no-explicit-any -- dsh SDK events without a schema */
import {
  COVER,
  DSH,
  ORACLE_WORDS,
  QUESTION_SCOPE,
  QUESTIONS,
  REPO_SIGNS,
  TURN,
} from "../delivery/index.ts";
import { markFrame } from "../shared/frame-text.ts";
import { words, wordsIn } from "../shared/lang.ts";
import { QUESTION_TOOLS } from "../shared/lifecycle-core.ts";
import {
  isNarrowMediatorCaps,
  parseCapSet,
  resolveEffectiveCaps,
  touchesHiddenSkill,
} from "../shared/mediator-lifecycle.ts";
import { repoSigns } from "../shared/reposigns.ts";
import { ritualCover } from "../shared/ritualcover.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { TURN_RITE } from "../shared/turnend.ts";
import { roleWord } from "./compaction.ts";
import { type DshCtx, listenerOf, loudOf } from "./console.ts";
import { isHeadless } from "./headless.ts";
import { type DshAgent, type Hearing, startHearing, turnMessage } from "./hearing.ts";
import { createHold } from "./hold.ts";
import { personSaid } from "./person.ts";
import { afterPublish } from "./publish.ts";
import { riteOutcome, type ShellRite } from "./rites.ts";
import { agentOf, createRoot } from "./root.ts";
import { createRootSeat } from "./rootseat.ts";
import { putStartWord, seatedStart } from "./start.ts";
import { createFirstStep, toTurn } from "./steer.ts";
import { createTurnEnds } from "./turnend.ts";

export type { DshCtx } from "./console.ts";

export function apply(ctx: DshCtx): void {
  const W = () => words(DSH);
  const startedAt = Date.now(); // the plugin's own start: no hold record written earlier is this session's
  const log = loudOf(ctx);
  const notDelivered = (why: string): void => log(W().notDelivered(why));
  const sendAfterPublish = (a: DshAgent, message: Record<string, unknown>): void =>
    void afterPublish(a, message).catch((e: Error) => notDelivered(e.message));
  const authDir = authDirFromEnv();
  let agent: DshAgent | null = null;
  let raw: any = null; // the root's agent itself: its status and maintenance (hold.ts)
  let headless = false; // the sign shows on agent/created, not on apply (observed, #11071)
  let source: unknown = null; // the root's start: startup or resume (start.ts)
  let hearing: Hearing | null = null;
  let eventSession: string | null = null;
  let personAt: { at: string } | null = null;
  let sendingPerson: object | null = null;
  let retryPerson = false;
  function flushPerson(session: string): void {
    if (sendingPerson) {
      retryPerson = true;
      return;
    }
    if (!personAt) return;
    const token = {};
    sendingPerson = token;
    void (async () => {
      const observed = personAt;
      if (!observed) return;
      const outcome = await personSaid(authDir, session, observed.at);
      if (sendingPerson === token && personAt === observed && outcome !== "retry") personAt = null;
    })().finally(() => {
      if (sendingPerson !== token) return;
      sendingPerson = null;
      if (retryPerson) {
        retryPerson = false;
        flushPerson(session);
      }
    });
  }
  const hold = createHold(notDelivered);
  const seenRitesInTurn = new Set<ShellRite>();
  // No cover — on, a frame proves the seat; else by the cover's rituals field.
  const turns = createTurnEnds({
    on: () => ritualCover(process.cwd(), COVER, authDir)?.on.has(TURN_RITE) ?? true,
    // A log line, never a turn of the plugin's own (#11362; as OpenCode's turnend.ts). dsh gives
    // no tool reply to ride: tools/post-execute's result has no shape common to every tool.
    wake: (text) => log(words(TURN).logged("root", text)),
    watched: () => !headless,
    person: () => {
      if (eventSession && eventSession === raw?.session?.id) {
        personAt = { at: new Date().toISOString() };
      }
    },
  });
  // A word of the hearing: into the root's first step, the turn running, a held idle, a new turn.
  const route = (m: unknown): unknown =>
    agent ? (hold.through(m) ?? toTurn(raw, agent.followup, m)) : notDelivered("no live agent");
  const first = createFirstStep(route);
  /** The root's agent as the hearing sees it: each frame it lays is known to the turn's end. */
  const heard = (): DshAgent | null =>
    agent && {
      followup: (m: any) => (turns.laid(m), first.take(m, raw?.status === "running") ?? route(m)),
    };

  const on = listenerOf(ctx, notDelivered);

  // The session's first agent is its root; a subagent spawned in the process takes none of
  // its hearing, start word or rituals (root.ts). A disposed root session makes the next
  // agent/created a new session's root — a long process (dsh web) has many.
  const root = createRoot();
  // The root's seat by the cover before its first model request (rootseat.ts, #11076).
  const seats = createRootSeat(ctx, startedAt, authDir, log);
  on("agent/created", (payload) => {
    const took = root.take(payload?.agent, payload?.source);
    if (took === "child") return;
    const fresh = payload?.source === "startup" || payload?.source === "resume";
    if (took === "root")
      putStartWord(payload?.agent, payload?.source, process.cwd(), notDelivered, authDir);
    const own = agentOf(payload?.agent);
    if (own) [agent, raw] = [own, payload.agent];
    if (took === "root" && fresh) {
      source = payload.source;
      seats.begin(payload?.agent, process.cwd());
      first.begin(payload.agent);
    }
    headless = isHeadless(ctx);
    if (!hearing)
      hearing = startHearing(
        heard,
        log,
        startedAt,
        () => {
          turns.forget();
          hold.end();
        },
        // The seat stopped (#12769): only this session's agent is cancelled — its turn aborted,
        // its queued work dropped; the process and its other sessions live on.
        () => {
          try {
            raw?.cancel?.({ kind: "hook", reason: "seat_stopped" });
          } catch (e) {
            log(W().notDelivered((e as Error).message));
          }
        },
      );
  });
  // Waterfalls before the root's first model request wait for its seating, no longer: the
  // prompt's assembly (system-prompt/assemble, context.scope — the agent; dsh-agent
  // lib/index.js:407-412) — its start word then names the seat taken (start.ts) — and the
  // request itself (payload, next).
  on("system-prompt/assemble", async (_assembly, context, next) => {
    const a = context?.scope;
    if (a && a === raw) await seats.request(a);
    const out = typeof next === "function" ? await next() : _assembly;
    return a && a === raw ? seatedStart(out, process.cwd(), source, seats.seated(), authDir) : out;
  });
  // The root's first step takes the words laid before it; a continued seated session waits there
  // for its hearing to give what waited for the seat (steer.ts).
  on("agent/pre-step", (payload, next) => {
    const wait = source === "resume" && !!seats.seated();
    return first.preStep(payload, next, wait, () => !!hearing?.key() || !hearing?.live());
  });
  on("agent/request", async (payload, next) => {
    await seats.request(payload?.agent);
    if (personAt && payload?.agent === raw && typeof raw?.session?.id === "string") {
      flushPerson(raw.session.id);
    }
    return typeof next === "function" ? next() : undefined;
  });
  on("session/disposed", (session) => {
    if (!root.ours(session)) return; // a subagent's session ended, the root's lives on
    hearing?.stop(); // the session is gone: nothing more goes into it
    hearing = null;
    agent = null;
    raw = null;
    personAt = null;
    sendingPerson = null;
    retryPerson = false;
    hold.end();
    first.end();
    seats.end();
    turns.forget();
    seenRitesInTurn.clear();
    root.end();
  });
  // Synchronously in the idle's own call: headless checks for its exit right after (hold.ts).
  on("agent/status", (p) => {
    if (p?.status === "idle" && raw && agent && p.agent === raw)
      hold.idle(raw, agent, headless, hearing?.live() ?? false);
  });
  on("tools/pre-execute", (exec, next) => {
    const toolName = String(exec?.name ?? "");
    const dir = process.cwd();
    if (QUESTION_TOOLS.has(toolName)) {
      const signs = repoSigns(dir, "dsh", REPO_SIGNS, COVER, authDir);
      if (QUESTION_SCOPE === "all" || signs.cover) {
        const cover = ritualCover(dir, COVER, authDir);
        return { kind: "reject", reason: wordsIn(QUESTIONS, cover?.lang).guard() };
      }
    }
    const devCaps = resolveEffectiveCaps(undefined, dir, authDir);
    if (
      isNarrowMediatorCaps(devCaps) &&
      touchesHiddenSkill(
        toolName,
        (exec?.arguments ?? exec?.input) as Record<string, unknown> | undefined,
        parseCapSet(devCaps).has("case"),
        dir,
      )
    ) {
      const cover = ritualCover(dir, COVER, authDir);
      return { kind: "reject", reason: wordsIn(ORACLE_WORDS, cover?.lang).guardHiddenSkill() };
    }
    return typeof next === "function" ? next() : undefined;
  });
  // A waterfall (exec, result, next): the decision passes unchanged, the lines go to the root.
  on("tools/post-execute", (exec, result, next) => {
    try {
      const outcome = riteOutcome(exec, result, process.cwd(), authDir, (kind) =>
        seenRitesInTurn.has(kind),
      );
      const a = agent;
      // The RITES words carry the delivery's mark themselves: no second one.
      if (outcome && a) {
        for (const kind of outcome.kinds) {
          seenRitesInTurn.add(kind);
          if (kind === "merge") seenRitesInTurn.add("push");
        }
        sendAfterPublish(a, turnMessage(outcome.text));
      }
    } catch (e) {
      log(W().notDelivered((e as Error).message));
    }
    return typeof next === "function" ? next() : undefined;
  });
  on("session/event", (session, ev) => {
    // A failed compaction kept the context: no word about a compaction that did not happen.
    if (!root.ours(session)) return;
    if (ev?.type === "turn/start") {
      seenRitesInTurn.clear();
      hold.turnStarted();
    }
    eventSession = typeof session?.id === "string" ? session.id : null;
    try {
      turns.onEvent(ev);
    } finally {
      eventSession = null;
    }
    if (ev?.type !== "compaction/end" || ev.error) return;
    const a = agent;
    if (!a || !hearing) return;
    sendAfterPublish(a, turnMessage(markFrame(roleWord(authDir, hearing.key(), process.cwd()))));
  });
}

/* eslint-enable @typescript-eslint/no-explicit-any */
