// One word of a stage for this session (graph @nks/nks-dev, node #14597): whose folder, whose mind,
// which stages are told here, and what was given already. The gate (stagegate.ts), the hooks
// (stagehook.ts) and the start (stagestart.ts) all ask here.
import { COVER, tool } from "../delivery/index.ts";
import type { Stage } from "../delivery/stages.ts";
import { createFeed, type Feed, type StageWord } from "../shared/agentfeed.ts";
import { createGiven } from "../shared/agentgiven.ts";
import { createAgentStore, type Source } from "../shared/agentstore.ts";
import { findBindingUpward } from "../shared/binding.ts";
import { codexSession, isAntigravityClient, isCodexClient } from "../shared/clients.ts";
import { findOwnMind, type MindCall } from "../shared/mindslice.ts";
import { sessionCwd, sessionParentPid } from "../shared/scope.ts";
import { BRIDGE_STAGES, CALL_STAGES, declaredStages } from "../shared/stagecan.ts";
import { aheadLine, type Picked } from "../shared/stagesahead.ts";
import { declares } from "../shared/toolreads.ts";
import { retryingReads } from "../shared/transient.ts";
import { callTool } from "./call.ts";
import { hasSettings, isNarrowOracle } from "./capabilities.ts";
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";
import { awaitHello } from "./hold.ts";
import { sessionOfBridge } from "./holdrecord.ts";
import { H } from "./holdstate.ts";
import { hasHook, type Hooked, hookFolder } from "./hookproof.ts";
import { withFullCapMindCall } from "./ownmind.ts";
import { apiRealmList } from "./realmapi.ts";
import { countOf, fullRealm, S } from "./stagecount.ts";
import { log } from "./streams.ts";
import { upstreamToolSchemas } from "./toolsync.ts";
import { state } from "./transport.ts";
import type { JsonRpcMessage } from "./types.ts";

/**
 * One for all the sessions of the daemon on one server: a term's read is made once (#11351). The same
 * address on another server is another graph.
 */
const feeds = new Map<string, Feed>();
/** By the list this session was served (#14887); none served yet — not known, so no. */
const takesMembership = (): boolean =>
  declares(upstreamToolSchemas().get(tool("search"))?.inputSchema, "membership");
function feedHere(): Feed {
  const server = CFG.serverUrl ?? "";
  const feed = feeds.get(server) ?? createFeed(createAgentStore({ takesMembership }));
  feeds.set(server, feed);
  return feed;
}
/** A call waits for a cold read no longer than this; the read goes on for the next one. */
const WAIT_MS = 4000;
const HELLO_MS = 4000;
/** Late-bound: call.ts sits in an import cycle and is not yet defined while this module loads. */
const call: MindCall = retryingReads((name, args) => callTool(name, args));

/** The stages told in this session; a record of any other goes with the start. */
function told(): ReadonlySet<Stage> {
  const name = harnessName();
  const agy = isAntigravityClient(name);
  // Codex names no subagent call to its hooks; Antigravity's show finished shell commands only.
  const unseen: Stage[] = agy ? ["edit", "subagent"] : isCodexClient(name) ? ["subagent"] : [];
  // A satellite's calls are not told: its hooks name the process of the root session.
  const calls =
    !CFG.satellite && hasHook(hooked())
      ? CALL_STAGES.filter((s) => !unseen.includes(s))
      : declaredStages(state.initParams);
  // A narrow session speaks to a human and leaves a case through the secretary, not by these tools.
  return new Set<Stage>([...(isNarrowOracle() ? (["start"] as const) : BRIDGE_STAGES), ...calls]);
}

const bindingOf = (cwd: string | null | undefined) =>
  cwd ? findBindingUpward(cwd, { ...COVER, noMigrate: true }, CFG.authDir) : null;

/** This session as its harness's hooks name it. */
function hooked(): Hooked {
  const name = harnessName();
  const harness = isAntigravityClient(name) ? "antigravity" : isCodexClient(name) ? "codex" : name;
  return { harness, pid: sessionParentPid(), session: S.session };
}

/** A tool call names its session where the harness has it do so. */
export function noteCall(msg: JsonRpcMessage): void {
  if (msg?.method === "tools/call") S.session = codexSession(msg.params) ?? S.session;
}

/** The folder of the session: as the harness named it, else at the stand, else the bridge's own. */
function place(named?: string | null): { realm: string; holon: string } | null {
  // Codex raises the bridge in its plugin's own folder, and a stand that named none holds that one:
  // unbound, it stands for nothing, and the project is the folder the hooks name.
  const bound = named
    ? bindingOf(named)
    : (bindingOf(H.standCwd) ?? bindingOf(sessionCwd()) ?? bindingOf(hookFolder(hooked())));
  const { graph, holon } = bound?.data ?? {};
  if (!graph || !holon) return null;
  return { realm: fullRealm(graph), holon };
}

/** The session works in a folder bound to a graph: only such a one has stages. */
export const inBoundFolder = (named?: string | null): boolean => place(named) !== null;

const handleOf = (address: string): string | null =>
  /^@([A-Za-z0-9_.-]+):/.exec(address)?.[1] ?? null;

/** The account's handle from this seat's own address; a seat without one — null. */
async function ownHandle(): Promise<string | null> {
  if (H.door?.address) return handleOf(H.door.address);
  const name = state.standing?.name ?? "";
  const hello = (await awaitHello(HELLO_MS)) as { standings?: { standing?: unknown }[] } | null;
  const named = (hello?.standings ?? [])
    .map((s) => (typeof s.standing === "string" ? s.standing : ""))
    .find((a) => a === name || a.endsWith(`:${name}`));
  return handleOf(H.door?.address ?? named ?? "");
}

/** The human's own graph, established once a session; none — null; not established — throws. */
async function ownMind(): Promise<string | null> {
  if (S.mind) return S.mind;
  if (hasSettings()) S.mind = await findOwnMind(call, { cacheKey: S });
  else if (CFG.satellite) {
    // A satellite has no settings tools (#12111): the handle is on its seat, the list — the api's.
    const handle = await ownHandle();
    if (!handle) {
      log("the satellite's seat address has no handle — the human's rules are not read for it");
      return null;
    }
    const list = async () => {
      const api = await apiRealmList();
      if (!("text" in api)) return null;
      const structured = { action: "list", realms: api.refs.map((ref) => ({ ref })) };
      return { text: api.text, structured };
    };
    S.mind = await findOwnMind(call, { cacheKey: S, handle, list });
  } else
    S.mind = await withFullCapMindCall(
      (c) => findOwnMind(retryingReads(c), { cacheKey: S }),
      "stand-slice",
    );
  return S.mind;
}

/** Before the start has established it, a seat's own handle names the graph; established as none — none. */
const mindAtHand = (): string | null => {
  if (S.mind !== undefined) return S.mind;
  const handle = handleOf(H.door?.address ?? "");
  return handle ? `@${handle}/mind` : null;
};

export interface Asked {
  stage: Stage;
  cwd?: string | null;
  /** A child session this bridge speaks for (stagecount.ts); none — the bridge's own. */
  child?: string | null;
  waitMs?: number;
  limit?: number;
  stops?: boolean;
  longOnly?: boolean;
  /** For a block the asker keeps itself: what was given before is not left out. */
  whole?: boolean;
}
export interface Answered {
  word: StageWord | null;
  /** Holons the graph did not give, and whether the human's graph is among the unread. */
  unread: { holons: string[]; mind: boolean } | null;
  /** The human has no own graph. */
  absent: boolean;
}

/**
 * The trace of a giving (#14804): by it a live session's journal says whether the rules came, without
 * the agent's word — and how many were withheld as another machine's (#14836). No text of a record
 * and no word of a human goes here.
 */
function trace(
  a: Asked,
  n: { given: number; left: number; foreign: Record<string, number> },
  picked: Picked | null,
  late: boolean,
): void {
  const root = sessionOfBridge() ?? S.session ?? "unnamed";
  const seat = state.standing?.name;
  const who = [a.child ? `${a.child} (child of ${root})` : root, seat && `seat ${seat}`];
  const known = picked ? picked.all - n.given - n.left : 0;
  const elsewhere = Object.entries(n.foreign).map(([host, k]) => `, ${k} foreign (${host})`);
  const what = `${n.given} given, ${known} known already, ${n.left} left${elsewhere.join("")}`;
  log(
    `rules: stage ${a.stage}, session ${who.filter(Boolean).join(", ")}: ${what}${late ? ", not all read" : ""}`,
  );
}

export async function wordOf(a: Asked): Promise<Answered> {
  const count = countOf(a.child);
  let picked: Picked | null = null;
  let foreign: Record<string, number> = {};
  const at = place(a.cwd);
  const start = a.stage === "start";
  const none: Answered = { word: null, unread: null, absent: false };
  // An unbound folder has no stages: the human's own records all go with the start.
  if (!at && !start) return none;
  const read = async (): Promise<Answered> => {
    let missed = false;
    let absent = false;
    const mind = start
      ? await ownMind()
          .then((m) => ((absent = !m), m))
          .catch(() => ((missed = true), null))
      : mindAtHand();
    let sources: Source[] = [];
    const word = await feedHere().word({
      call,
      place: at,
      mind,
      stage: a.stage,
      can: at ? told() : new Set<Stage>(["start"]),
      given: a.whole ? createGiven() : count.given,
      limit: a.limit,
      stops: a.stops,
      longOnly: a.longOnly,
      onUnread: (s) => (sources = s),
      onPicked: (p) => (picked = p),
      onForeign: (byHost) => (foreign = byHost),
    });
    const holons = sources.flatMap((s) => (s.kind === "mind" ? [] : (s.holon ?? [])));
    const unread = { holons, mind: missed || sources.some((s) => s.kind === "mind") };
    return { word, unread: holons.length || unread.mind ? unread : null, absent };
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Answered>(
    (r) =>
      (timer = setTimeout(
        () => r({ ...none, unread: { holons: at ? [at.holon] : [], mind: start } }),
        a.waitMs ?? WAIT_MS,
      )),
  );
  const got = await Promise.race([read().catch(() => none), late]);
  clearTimeout(timer);
  const left = got.word?.left ?? 0;
  if (!got.word?.text) got.word = null;
  const laid = got.word?.laid ?? [];
  count.given.note(laid);
  // The other records of the stage were not looked at: what waits of them goes on waiting.
  if (a.longOnly) {
    if (got.word) trace(a, { given: laid.length, left, foreign }, null, false);
    return got;
  }
  trace(a, { given: laid.length, left, foreign }, picked, !picked || !!got.unread);
  // The start names the stages ahead that have records: once, and again if not all was read (#14820).
  const ahead =
    start && picked && (a.whole || !count.named) ? aheadLine(picked, isNarrowOracle()) : null;
  if (ahead) {
    got.word = { text: [got.word?.text, ahead].filter(Boolean).join("\n\n"), laid, left };
    count.named = !got.unread;
  }
  // Only the bridge's own session has answers for the rest to ride.
  if (!a.child && (left || (start && got.unread))) S.waiting.set(a.stage, a.cwd ?? null);
  else if (!a.child) S.waiting.delete(a.stage);
  if (start && got.word) count.started = true;
  return got;
}

/**
 * A stage that has had its stop is not stopped again, but a record new or changed since is not lost:
 * it waits for the next answer. The call itself is not held.
 */
export function recheck(stage: Stage, cwd?: string | null): void {
  const at = place(cwd);
  if (!at) return;
  void feedHere()
    .word({ call, place: at, mind: mindAtHand(), stage, can: told(), given: S.given })
    .then((word) => word && S.waiting.set(stage, cwd ?? null))
    .catch(() => {});
}
