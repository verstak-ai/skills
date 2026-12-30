// The daemon's orchestration: the flag and the named graph boundary (graph @nks/nks-dev,
// nodes #7513, #7514, #8202). The daemon is the owner of runs: the flag lives in its hand and
// persists next to the grant, so a restarted daemon keeps it. The door these ops ride is
// orchestra-door.ts; this file is what they mean. A machine nobody decided for is on by default
// (orchestra-default.ts, #14646). Enabling by hand needs the machine's consent — the
// daemon's environment or `on` typed at a terminal (orchestra-flag.ts) — and without it the
// enabling is refused aloud, the flag untouched. The tact (`step`, and the daemon's own timer
// while leading) reads in orchestra-tact.ts and leads in orchestra-lead.ts; the run registry
// is orchestra-runs.ts.
import type { Server } from "node:net";

import { ORCHESTRA, type OrchestraWords } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { execPending, observeExec } from "./exec-exit.ts";
import { settleAuto } from "./orchestra-auto.ts";
import { switchAuto } from "./orchestra-auto-switch.ts";
import { orchestraByDefault } from "./orchestra-default.ts";
import { readDemands } from "./orchestra-demands.ts";
import { type OrchestraAnswer, type OrchestraServe } from "./orchestra-door.ts";
import { envAdmitted, orchestraAdmitted, readOrchestraFlag } from "./orchestra-flag.ts";
import { setServedServer } from "./orchestra-headless-bridge.ts";
import { setSeatHolders } from "./orchestra-holders.ts";
import { leadAct } from "./orchestra-lead.ts";
import { goneOrLeaving, isLeaving, settledBy } from "./orchestra-leave.ts";
import { type Notify, tellFailures } from "./orchestra-notify.ts";
import { parseOnly, selectedStep } from "./orchestra-only.ts";
import { orcaAdmission } from "./orchestra-orca.ts";
import { ownHandle } from "./orchestra-own.ts";
import { type DefaultScope, defaultScope } from "./orchestra-pass.ts";
import { planTact } from "./orchestra-plan.ts";
import { heldBy, type SeatHolder } from "./orchestra-reap-held.ts";
import { noteRegistered, settleRegistrations } from "./orchestra-register-settle.ts";
import { orchestraStatus } from "./orchestra-status.ts";
import { switchOrchestra } from "./orchestra-switch.ts";
import { realmShort, stepTact } from "./orchestra-tact.ts";
import { openOrchestraWatch } from "./orchestra-watch.ts";
import { onRegistered } from "./register-hook.ts";

const w = (): OrchestraWords => words(ORCHESTRA);

/** The daemon's way to its server's api: the base beside the channel (shared/channel.ts
 * apiBase — live-verified: the mcp server url does not name the REST doors), "" when
 * unknown, discovered from the daemon's live sessions or the hold records on disk. */
export interface OrchestraNet {
  base: () => string;
  /** The daemon's key (PAT or the grant's access token, as the transport's bearer reads it). */
  token: () => string | null;
  /** The discovered half of the boundary: realms of the machine's live places (#8202). */
  realms?: () => string[];
  /** Where in that half new agents are raised; null — everywhere (orchestra-realms.ts). */
  roots?: () => string[] | null;
  /** The mcp server url — the launcher descriptions are read there, in mind (#5042). */
  mcp?: () => string;
  /** The flag moved: the daemon re-reads whether it is held by leading. */
  changed?: () => void;
  /** The daemon's live sessions standing a seat — a launch's client among them is not reaped. */
  seats?: () => SeatHolder[];
  /** One channel word to a role from a seat of the daemon's sessions (orchestra-notify.ts). */
  notify?: Notify;
}

/** Keep the daemon for consented raising OR an owned exec lifecycle; step still checks the flag. */
export const orchestraLeading = (authDir: string): boolean =>
  execPending(authDir) || (orchestraAdmitted(authDir) && readOrchestraFlag(authDir)?.on === true);

/** The door, and the daemon's own tact while leading — no agent, no human in the loop (#7513). */
export async function openOrchestra(
  authDir: string,
  serve: OrchestraServe,
  paused: () => boolean,
  say: (line: string) => void,
  waitMs: number,
  changed: () => void,
): Promise<Server> {
  const door = await openOrchestraWatch(
    authDir,
    serve,
    paused,
    say,
    () => orchestraAdmitted(authDir) && readOrchestraFlag(authDir)?.on === true,
    waitMs,
  );
  // Before anything is switched on: whether there is a permission to inherit (#14853).
  settleAuto(authDir);
  // Nobody decided yet: on by default where the machine can raise agents (#14646).
  void orchestraByDefault(authDir, paused, say).then(
    (on) => on && changed(),
    (e: Error) => say(`the orchestrator's default is not laid: ${e.message}`),
  );
  return door;
}

/**
 * The daemon's answers of the door's ops. `on` extends the named boundary — the human adds
 * graphs; `off` clears it; `status` reads what lies, cursors and last outcomes included;
 * `step` is one reading tact over the named boundary. The discovered half of the boundary
 * (the graphs of the machine's live agents) is not kept in the flag: the daemon reads it
 * from its sessions when it reads the queue — it arrives with the raising slice.
 */
export function orchestraServe(authDir: string, net?: OrchestraNet): OrchestraServe {
  // A stop order's force stop of a headless run spares another live seat's process (#7522).
  if (net?.seats) setSeatHolders(net.seats);
  // A headless run's bridge is handed this server outright, never left to a default (#12904).
  if (net?.mcp) setServedServer(net.mcp);
  /** Where the default raises now; null — the person's word (orchestra-pass.ts). */
  const scopeNow = (): Promise<DefaultScope> =>
    defaultScope(
      () => {
        const roots = net?.roots?.() ?? null;
        return roots && [...(readOrchestraFlag(authDir)?.realms ?? []), ...roots];
      },
      () => readOrchestraFlag(authDir)?.on === true,
      realmShort(net?.base() ?? "", net?.token() ?? ""),
    );
  // One tact at a time: the timer's and a caller's step never interleave their launches.
  let tacting: Promise<unknown> = Promise.resolve();
  settledBy(() => tacting);
  // A headless run's seat bound at its own session's registration: proven then, written in the
  // tact's order (orchestra-register-bind.ts).
  // Every exit pass and tact settles the proofs in flight first (orchestra-register-settle.ts).
  onRegistered((reg) => {
    noteRegistered(authDir, reg);
    const next = tacting.then(() => settleRegistrations(authDir));
    tacting = next.catch(() => {});
  });
  // A previously launched client's lifecycle survives `off`; this grants no raising consent.
  let observing = false;
  setInterval(() => {
    if (isLeaving() || observing || !execPending(authDir)) return;
    observing = true;
    // The boundary as the tact keeps it, read at the exit: a narrowed one arms no sleep (#10995).
    const next = tacting.then(() =>
      observeExec(
        authDir,
        net?.base() ?? "",
        net?.token() ?? null,
        [...new Set([...(readOrchestraFlag(authDir)?.realms ?? []), ...(net?.realms?.() ?? [])])],
        net?.seats,
        () => settleRegistrations(authDir),
      ),
    );
    tacting = next.catch(() => {});
    void next
      .catch(() => process.stderr.write("exec_observer_failed\n"))
      .finally(() => {
        observing = false;
      });
  }, 5_000).unref();
  const step = (gone?: { gone: boolean }, timer = false): Promise<OrchestraAnswer> => {
    const next = tacting.then(() => stepOnce(goneOrLeaving(gone), timer));
    tacting = next.catch(() => {});
    return next;
  };
  const stepOnce = async (gone?: { gone: boolean }, timer = false): Promise<OrchestraAnswer> => {
    const flag = readOrchestraFlag(authDir);
    if (isLeaving()) return { ok: false, said: "daemon_leaving" };
    if (!flag?.on) return { ok: true, said: w().stepEmpty() };
    await settleRegistrations(authDir);
    const n = net ?? {
      base: (): string => "",
      token: (): string | null => null,
      realms: (): string[] => [],
    };
    const boundary = [...new Set([...flag.realms, ...(n.realms?.() ?? [])])];
    if (!boundary.length) return { ok: true, said: w().stepEmpty() };
    const base = n.base();
    const token = n.token();
    const act =
      base && token
        ? leadAct(
            authDir,
            base,
            token,
            n.mcp?.() ?? "",
            orchestraAdmitted(authDir),
            heldBy(n.seats ?? (() => [])),
            n.seats,
            scopeNow(),
            timer,
          )
        : undefined;
    const own = (): Promise<string | null> =>
      token ? ownHandle(n.mcp?.() ?? "", token, timer) : Promise.resolve(null);
    const answer = await stepTact(authDir, base, token, boundary, gone, act, false, own);
    await tellFailures(authDir, flag, n.notify, n.realms?.() ?? []);
    return answer;
  };
  return async (op, realms, gone, extra) => {
    const only = extra?.only === undefined ? undefined : parseOnly(extra.only);
    if (only === null || (only && ((op !== "step" && op !== "plan") || realms.length !== 1)))
      return { ok: false, said: "only_requires_step_case/invite_and_one_realm" };
    if (only && op === "step") {
      const next = tacting.then(async () => {
        if (isLeaving()) return { ok: false, said: "daemon_leaving" };
        const flag = readOrchestraFlag(authDir);
        if (!(extra?.consent === true || envAdmitted() || (flag?.on && orchestraAdmitted(authDir))))
          return { ok: false, said: "only_not_admitted" };
        const boundary = [...new Set([...(flag?.realms ?? []), ...(net?.realms?.() ?? [])])];
        return selectedStep(
          authDir,
          net?.base() ?? "",
          net?.token() ?? null,
          net?.mcp?.() ?? "",
          realms,
          boundary,
          only,
          // Typed at a terminal, this one step is the person's word.
          extra?.consent === true ? null : await scopeNow(),
          goneOrLeaving(gone),
          net?.seats?.(),
        );
      });
      tacting = next.catch(() => {});
      return next;
    }
    if (op === "demands") {
      const flag = readOrchestraFlag(authDir);
      const boundary = [...new Set([...(flag?.realms ?? []), ...(net?.realms?.() ?? [])])];
      const demands = await readDemands(
        net?.base() ?? "",
        net?.token() ?? null,
        realms,
        boundary,
        gone,
      );
      return {
        ok: demands.complete,
        said: "",
        demands: {
          ...demands,
          start: demands.start.map(({ room, ...row }) => ({ ...row, room_seq: Number(room) })),
        },
      };
    }
    if (op === "on" || op === "off") return switchOrchestra(authDir, net, op, realms, extra);
    if (op === "auto") return switchAuto(authDir, net, extra);
    if (op === "step") return step(gone, extra?.timer === true);
    if (op === "plan") {
      const flag = readOrchestraFlag(authDir);
      // The machine's boundary as demands keeps it (#8202): a named graph narrows, never widens.
      const boundary = [...new Set([...(flag?.realms ?? []), ...(net?.realms?.() ?? [])])];
      const admission = await orcaAdmission();
      const plan = await planTact(
        authDir,
        net?.base() ?? "",
        net?.token() ?? null,
        net?.mcp?.() ?? "",
        realms.length ? realms : boundary,
        boundary,
        only,
        () => {
          const token = net?.token();
          return token ? ownHandle(net?.mcp?.() ?? "", token) : Promise.resolve(null);
        },
        await scopeNow(),
      );
      return { ...plan, said: `${admission}\n${plan.said}` };
    }
    const status = orchestraStatus(authDir, net?.realms?.() ?? []);
    return { ...status, said: `${status.said}\n${await orcaAdmission()}` };
  };
}
