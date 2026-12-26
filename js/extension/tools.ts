// The "tools" half — the server's tools through the bridge: registers every tool under its own
// name with raw JSON Schema parameters passed straight to pi.
import { existsSync } from "node:fs";
import { dirname } from "node:path";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { envName, LOGGERS, method, PI, PLUGIN, PRODUCT, tool } from "../delivery/index.ts";
import { bbProfile, checkBbTools, profileEnv } from "../shared/bb-profile.ts";
import { Bridge, resultToContent, snippet, toParameters } from "../shared/bridge-client.ts";
import { HARNESS_VERSION_ENV, PI_CLIENT, SKILLS_ROOT_ENV } from "../shared/clients.ts";
import { words } from "../shared/lang.ts";
import { enterCase, type LaunchCall, parseLaunch, withWord } from "../shared/launch.ts";
import { createSeatRealms, type SeatRealms, withHarnessModel } from "../shared/seatmodel.ts";
import { findBridge, type Notify, packagedBridgePath, tellHomeBridge } from "./home-copy.ts";
import { type PulseWord, seatedBy, setupPulse } from "./pulse.ts";
import { PI_CAPABILITIES, setupStages } from "./stages.ts";
import { setupUsage } from "./usage.ts";

export type ChannelEventSink = (params: any) => void;

/** How long to wait for the bridge to come up BEFORE letting the session start go. */
const READY_WAIT_MS = Number(process.env[envName("MCP_READY_WAIT_MS")] || 20000);
/** The handshake's own ceiling. Generous: the first run takes the human to the browser. */
const HANDSHAKE_MS = Number(process.env[envName("MCP_HANDSHAKE_MS")] || 600000);
/** The "still waiting" tick of a long call. */
const TICK_MS = 15000;
/** The handshake retry tick while the bridge waits for the human's sign-in. */
const AUTH_POLL_MS = Number(process.env[envName("MCP_AUTH_POLL_MS")] || 3000);
/** The bridge's "sign-in needed" refusal: the bridge holds the published sign-in — do not put it down (#4795). */
const AUTH_PENDING = /authorization required/i;

const PROTOCOL = "2025-06-18";

/* eslint-disable @typescript-eslint/no-explicit-any -- bridge answers come without a schema */

/** A tool answer's text; a refusal (isError) is a throw with its words. */
function textOrThrow(name: string, result: any): string {
  const text = resultToContent(result)
    .map((c) => (c.type === "text" ? c.text : "[image]"))
    .join("\n");
  if (result?.isError) throw new Error(text || words(PLUGIN).refusalNoText(name));
  return text;
}

/**
 * What the bridge learns of the host only by environment (#6226): pi's version from the loader
 * (none given — none declared), and the set's root — the package the extension came with;
 * no package beside it — no root named.
 */
async function hostEnv(): Promise<Record<string, string>> {
  const env: Record<string, string> = {};
  try {
    const bridge = packagedBridgePath();
    if (existsSync(bridge)) env[SKILLS_ROOT_ENV] = dirname(dirname(dirname(bridge)));
  } catch {
    /* the loader gave no own path — no root named */
  }
  try {
    const { VERSION } = await import("@earendil-works/pi-coding-agent");
    if (typeof VERSION === "string" && VERSION.trim()) env[HARNESS_VERSION_ENV] = VERSION.trim();
  } catch {
    /* pi did not give its package — no version declared */
  }
  return env;
}

/**
 * A satellite's stand names the model pi runs (#7591); other calls go as they came.
 * `seats` — the graphs the bridge holds seats in (its "held" and "beside" words).
 */
const withModel = (name: string, args: any, ctx: any, seats: SeatRealms) =>
  name === tool("stand") ? withHarnessModel(args, ctx?.model?.id, seats.realms()) : args;

/** A tool call by the bridge — for the launch line: a service move, not the agent's work (#6510). */
const callVia =
  (b: Bridge, ctx: any, seats: SeatRealms): LaunchCall =>
  async (name, args) =>
    textOrThrow(
      name,
      await b.request(
        "tools/call",
        { name, arguments: withModel(name, args, ctx, seats) },
        { service: true },
      ),
    );

/**
 * The "tools" half: its own handlers, its own state, its own failure. `onChannel` — the channel
 * half's door: the child bridge's standing notifications go there.
 */
export type ListedSink = (names: readonly string[]) => void;
export function setupBridge(
  pi: ExtensionAPI,
  onChannel: ChannelEventSink,
  onListed: ListedSink = () => {},
): void {
  const W = words(PI),
    P = words(PLUGIN);
  let bridge: Bridge | null = null;
  // Tools dropped by list_changed — re-enabled when back with a new bridge.
  const offByUs = new Set<string>(),
    known = new Set<string>();
  let notify: Notify = () => {};

  /** The seat the bridge holds — from its "held" word; the launch line names it. */
  let heldName: string | null = null;
  /** The graphs of the bridge's seats — a satellite's busy line goes alone only there (#7591). */
  const seats = createSeatRealms();
  /** The bridge came up as a satellite (`--satellite`) — for a launch line with the launcher's seat. */
  let satellite = false;
  /** pi's id of the session the bridge serves (session_start); null — pi named none. */
  let sessionId: string | null = null;
  /** pi's JSONL transcript path of the session, handed to the bridge for the graph oracle. */
  let sessionFile: string | null = null;

  const capsFlag = `${PRODUCT}-capabilities`;
  (pi as { registerFlag?: typeof pi.registerFlag }).registerFlag?.(capsFlag, {
    description: "Comma-separated bridge capability groups (e.g. oracle or oracle,case)",
    type: "string",
  });
  const activeCapabilities = (): string => {
    const flagVal = (pi as { getFlag?: typeof pi.getFlag }).getFlag?.(capsFlag);
    return (
      (typeof flagVal === "string" && flagVal.trim()) ||
      process.env[envName("BRIDGE_CAPABILITIES")]?.trim() ||
      ""
    );
  };

  async function raise(args: string[] = []): Promise<void> {
    tellHomeBridge(notify);
    const found = findBridge();
    if (!found.path) {
      notify(P.noBridge(found.tried.join(", ")), "error");
      return;
    }

    const profile = bbProfile(process.cwd(), (m) => notify(P.profileUnread(m), "warning"));
    const caps = profile ?? activeCapabilities();
    const spawnArgs =
      caps && !args.includes("--capabilities") ? [...args, "--capabilities", caps] : args;

    // The session this bridge serves, named to it (#12751): its subscribe and end carry pi's id.
    const env = {
      ...(await hostEnv()),
      ...profileEnv(profile),
      ...(sessionId ? { [envName("HARNESS_SESSION")]: sessionId } : {}),
      ...(sessionFile ? { [envName("HARNESS_TRANSCRIPT")]: sessionFile } : {}),
    };
    const b = new Bridge(
      found.path,
      (line) => notify(P.bridgeLine(line), "info"),
      (method, params) => {
        // Standing frames come as the standard notification with the channel logger.
        if (method === "notifications/message" && params?.logger === LOGGERS.channel) {
          const name = params?.data?.kind === "held" ? params?.data?.place?.name : null;
          if (typeof name === "string" && name) heldName = name;
          seats.see(params?.data);
          onChannel(params);
          if (seatedBy(params?.data)) {
            pulse.seated(); // the new daemon's scope knows no turn (pulse.ts)
            void flushPerson();
          }
        }
        // The server changed its tools under the bridge's reopened session: reread and register (#5406).
        if (method === "notifications/tools/list_changed") void relist(b);
      },
      undefined,
      spawnArgs,
    );
    bridge = b;
    satellite = spawnArgs.includes("--satellite");
    b.start(env);

    // "Sign-in needed" is no failure: the bridge published the sign-in and listens on its port;
    // putting it down would send the human's click to a refused connection (#4795, #4712). The
    // extension tells the link and repeats the handshake until the grant lands — matched by the
    // refusal's word, not the code. Said once per sign-in and code (#6570).
    let toldLogin = false;
    let toldLinks = "";
    const deadline = Date.now() + HANDSHAKE_MS;
    const untilAuthed = async <T>(ask: () => Promise<T>): Promise<T> => {
      for (;;) {
        try {
          return await ask();
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          if (!AUTH_PENDING.test(message) || bridge !== b || Date.now() + AUTH_POLL_MS > deadline)
            throw e;
          const links = [/open in a browser: (\S+)/, /from another device: (\S+)/]
            .map((re) => re.exec(message)?.[1] ?? "")
            .join(" ");
          if (!toldLogin || links !== toldLinks) {
            toldLogin = true;
            toldLinks = links;
            notify(W.needLogin(message), "warning");
          }
          await new Promise((r) => setTimeout(r, AUTH_POLL_MS));
        }
      }
    };
    const init = await untilAuthed(() =>
      b.request(
        "initialize",
        {
          protocolVersion: PROTOCOL,
          capabilities: PI_CAPABILITIES,
          clientInfo: { name: PI_CLIENT, version: "1" },
        },
        { timeoutMs: HANDSHAKE_MS },
      ),
    );
    if (bridge !== b) return b.stop(); // the session changed while we waited
    b.notify("notifications/initialized");

    // tools/list is paged: the server may give a cursor.
    const tools: any[] = [];
    let cursor: string | undefined;
    do {
      const page = await untilAuthed(() =>
        b.request("tools/list", cursor ? { cursor } : {}, {
          timeoutMs: HANDSHAKE_MS,
        }),
      );
      for (const t of page?.tools ?? []) tools.push(t);
      cursor = page?.nextCursor;
    } while (cursor);
    if (bridge !== b) return b.stop();

    // Registering the list: first at start, again on the bridge's list_changed (#5406); pi keeps a
    // tool by name — a repeat replaces it; a tool the server dropped leaves the active set.
    function registerAll(list: any[]): void {
      if (profile) checkBbTools(list);
      for (const t of list) known.add(String(t.name));
      for (const listed of list) {
        const name = String(listed.name);
        pi.registerTool({
          name,
          label: name,
          description: String(listed.description ?? ""),
          promptSnippet: snippet(String(listed.description ?? "")),
          parameters: toParameters(listed.inputSchema) as any,
          async execute(_toolCallId, params, signal, onUpdate, c) {
            const live = bridge;
            if (!live) throw new Error(W.notUp(name));
            const started = Date.now();
            onUpdate?.({ content: [{ type: "text", text: W.calling(name) }], details: {} });
            const tick = setInterval(() => {
              onUpdate?.({
                content: [
                  {
                    type: "text",
                    text: W.stillWaiting(name, Math.round((Date.now() - started) / 1000)),
                  },
                ],
                details: {},
              });
            }, TICK_MS);
            tick.unref?.();
            try {
              const result = await live.request(
                "tools/call",
                {
                  name,
                  arguments: withModel(name, params ?? {}, c, seats),
                  ...(name === tool("oracle")
                    ? { _meta: { leaf: c?.sessionManager?.getLeafId?.() } }
                    : {}),
                },
                { signal }, // no ceiling: the first call may go to the human's browser
              );
              // A tool's refusal is a throw — only it sets isError.
              if (result?.isError) textOrThrow(name, result);
              const content = resultToContent(result);
              return {
                content,
                details: { tool: name, structuredContent: result?.structuredContent },
              };
            } finally {
              clearInterval(tick);
            }
          },
        });
      }
    }

    let relisting = false;
    let relistQueued = false;
    async function relist(from: Bridge): Promise<void> {
      if (bridge !== from) return;
      if (relisting) return void (relistQueued = true);
      relisting = true;
      try {
        const fresh: any[] = [];
        let next: string | undefined;
        do {
          const page = await from.request("tools/list", next ? { cursor: next } : {}, {
            timeoutMs: HANDSHAKE_MS,
          });
          for (const t of page?.tools ?? []) fresh.push(t);
          next = page?.nextCursor;
        } while (next);
        if (bridge !== from) return;
        const kept = new Set(fresh.map((t) => String(t.name)));
        const added = fresh.map((t) => String(t.name)).filter((n) => !known.has(n));
        const dropped = tools.map((t) => String(t.name)).filter((n) => !kept.has(n));
        registerAll(fresh);
        const back = [...offByUs].filter((n) => kept.has(n));
        const enable = [...new Set([...added, ...back])];
        for (const n of dropped) offByUs.add(n);
        for (const n of back) offByUs.delete(n);
        if (dropped.length || enable.length)
          pi.setActiveTools([
            ...new Set([...pi.getActiveTools().filter((n) => !dropped.includes(n)), ...enable]),
          ]);
        tools.splice(0, tools.length, ...fresh);
        onListed([...kept]);
        notify(W.serverChanged(fresh.length), "info");
      } catch (e) {
        if (bridge !== from) return;
        notify(P.relistFailed((e as Error).message), "warning");
      } finally {
        relisting = false;
        if (relistQueued && bridge === from) {
          relistQueued = false;
          void relist(from);
        }
      }
    }

    // A new bridge — a new list: known but missing names leave the active set, newly appearing and returning ones are enabled.
    const listed = new Set(tools.map((t) => String(t.name)));
    const added = tools.map((t) => String(t.name)).filter((n) => !known.has(n));
    const gone = [...known].filter((n) => !listed.has(n));
    const returned = [...offByUs].filter((n) => listed.has(n));
    const enableInit = [...new Set([...added, ...returned])];
    registerAll(tools);
    for (const n of gone) offByUs.add(n);
    for (const n of returned) offByUs.delete(n);
    if (gone.length || returned.length)
      pi.setActiveTools([
        ...new Set([...pi.getActiveTools().filter((n) => !gone.includes(n)), ...enableInit]),
      ]);
    onListed([...listed]);

    const server = init?.serverInfo;
    const raised = toldLogin ? W.raisedSignedIn : W.raised;
    notify(raised(server?.name ?? W.server(), server?.version ?? "", tools.length), "info");
  }

  /** Raising the session's bridge — the launch line waits for it before calling tools. */
  let raising: Promise<void> = Promise.resolve();
  const raiseLoud = (args: string[] = []): Promise<void> =>
    raise(args).catch((e: Error) => {
      notify(P.notRaised(e.message), "error");
      bridge?.stop();
      bridge = null;
    });
  /** The session's first prompt has passed — the launch line runs only in it. */
  let prompted = false;
  let pulse: PulseWord = { reset: () => {}, seated: () => {}, stop: () => {} };
  let personAt: string | null = null;
  let generation = 0;
  let sendingPerson: object | null = null;
  let retryPerson = false;
  async function flushPerson(): Promise<void> {
    if (sendingPerson) {
      retryPerson = true;
      return;
    }
    const at = personAt;
    const live = bridge;
    if (!at || !live) return;
    const token = {};
    sendingPerson = token;
    try {
      const reply = await live.request(
        method("person_said"),
        { observed_at: at },
        { timeoutMs: 1500 },
      );
      if (
        sendingPerson === token &&
        bridge === live &&
        personAt === at &&
        (reply?.person_refused === true || reply?.person_said_at >= at)
      )
        personAt = null;
    } catch (e) {
      if (sendingPerson === token && personAt === at && (e as { code?: unknown }).code === -32602)
        personAt = null;
      // Other unconfirmed observations stay for the next opportunity.
    } finally {
      if (sendingPerson === token) {
        sendingPerson = null;
        if (retryPerson) {
          retryPerson = false;
          void flushPerson();
        }
      }
    }
  }
  function flushWhenRaised(mine: number): void {
    void raising.then(() => {
      if (mine === generation) void flushPerson();
    });
  }

  // The launch line with a case (shared/launch.ts): the first prompt stands and enters the case
  // before the model's turn. The launcher's seat — the "from <seat>" tail, else the SATELLITE_OF
  // variable: the bridge comes up again as a satellite and stands beside it; no seat — its own.
  pi.on("input", async (event, ctx) => {
    const mine = generation;
    if (event.source === "interactive") personAt = new Date().toISOString();
    if (prompted) {
      flushWhenRaised(mine);
      return { action: "continue" };
    }
    prompted = true;
    const l = parseLaunch(event.text);
    if (!l) {
      flushWhenRaised(mine);
      return { action: "continue" };
    }
    const of = l.of ?? (process.env[envName("SATELLITE_OF")]?.trim() || null);
    if (of && !satellite) {
      bridge?.stop();
      bridge = null;
      raising = raiseLoud(["--satellite"]);
    }
    await raising;
    if (mine !== generation) return { action: "continue" };
    void flushPerson();
    const live = bridge;
    const word = live
      ? await enterCase(l, callVia(live, ctx, seats), of, () => heldName)
      : W.launchNoBridge(String(l.no));
    return { action: "transform", text: withWord(event.text, word) };
  });

  pi.on("session_start", async (_event, ctx) => {
    generation++;
    notify = ctx.hasUI ? (t, l) => ctx.ui.notify(t, l ?? "info") : () => {};
    bridge?.stop();
    bridge = null;
    pulse.reset(); // the old session's turn and read clocks are not the new one's (pulse.ts)
    prompted = false;
    personAt = null;
    sendingPerson = null;
    retryPerson = false;
    heldName = null;
    seats.clear();
    const id: unknown = ctx.sessionManager?.getSessionId?.();
    sessionId = typeof id === "string" && id.trim() ? id.trim() : null;
    const file: unknown = (
      ctx.sessionManager as { getSessionFile?: () => unknown } | undefined
    )?.getSessionFile?.();
    sessionFile = typeof file === "string" && file.trim() ? file.trim() : null;

    const work = raiseLoud();
    raising = work;

    // A bounded wait: the fast path fits in seconds; a long OAuth does not hold the session hostage.
    let done = false;
    void work.then(() => {
      done = true;
    });
    await Promise.race([
      work,
      new Promise<void>((r) => {
        const t = setTimeout(() => {
          if (!done) notify(W.stillRaising(), "info");
          r();
        }, READY_WAIT_MS);
        t.unref?.();
      }),
    ]);
  });

  // The rules of a stage before its first call (stages.ts, #14597).
  setupStages(pi, () => bridge);
  // Session usage — to the bridge while it holds a seat (usage.ts, #6271).
  setupUsage(pi, () => (heldName ? bridge : null));
  // The turn's word for the seat's pulse — kept by the bridge before a seat too (pulse.ts, #7529).
  pulse = setupPulse(pi, () => bridge);

  pi.on("session_shutdown", async () => {
    generation++;
    // Idempotent: pi calls this on paths where nothing came up too.
    pulse.stop();
    personAt = null;
    sendingPerson = null;
    retryPerson = false;
    bridge?.stop();
    bridge = null;
  });
}

/* eslint-enable @typescript-eslint/no-explicit-any */
