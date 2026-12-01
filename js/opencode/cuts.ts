// The interrupt of a stopped session's turn (graph @nks/nks-dev, nodes #7439, #7440, #7519),
// and how it ended: a full stop reports interrupt/queues, the archive ceiling and client exit
// or a local intermediate phase for the bridge's own Run (#9256). A real refusal stays failed.
// A cut belongs to the stops over the session's chain
// (halts.ts stopOf): a new stop of the session or of any ancestor cuts it anew. The outcomes lie
// in the process's registry (cutwait.ts): another instance's cuts count too.

import { envName, GLOBAL_PREFIX, method } from "../delivery/index.ts";
import { type Bridge } from "../shared/bridge-client.ts";
import { archivePhase, isHaltPhase } from "../shared/halt-phase.ts";
import {
  claim,
  type CutOutcome,
  forget as unsettle,
  outcomeOf,
  settle as settled,
} from "./cutwait.ts";

export type { CutOutcome };

/** How long the bridge is given to take the stop's outcome. */
const HALTED_MS = 10_000;
/** Past the bridge's own wait for the harness (20 s) its order is answered without us; the variable is a probe seam. */
const ANSWER_CAP_MS = Number(process.env[envName("OPENCODE_HALT_CAP_MS")]) || 30_000;

/**
 * A "stopped" event of a stop order (`order` — its id): once the interrupt of the session and its
 * descendants ended with the requested effect, its bridge hears method("halted") {order, ok, code?}. Settles
 * when that answer is given (or the cap passed): only then may the bridge go down. Past the cap
 * the wait for the outcome is dropped (`signal`).
 */
export function answerHalt(
  bridge: Bridge | null,
  ev: { order?: unknown } | undefined,
  outcome: (signal: AbortSignal) => Promise<CutOutcome>,
): Promise<void> {
  const order = ev?.order;
  if (typeof order !== "string") return Promise.resolve();
  const capped = new AbortController();
  const answered = outcome(capped.signal).then((code) =>
    bridge
      ?.request(
        method("halted"),
        { order, ok: code === null, ...(code ? { code } : {}) },
        { timeoutMs: HALTED_MS, service: true },
      )
      .then(
        () => {},
        () => {},
      ),
  );
  let t: ReturnType<typeof setTimeout> | undefined;
  const cap = new Promise<void>((done) => {
    t = setTimeout(done, ANSWER_CAP_MS);
    (t as { unref?: () => void }).unref?.();
  });
  return Promise.race([answered, cap]).finally(() => {
    clearTimeout(t);
    capped.abort();
  });
}

/** How many times a stop's refused interrupt is tried, and how long apart. */
const CUT_TRIES = 3;
const CUT_RETRY_MS = 500;

export interface CutDeps {
  stopOf: (id: string) => string | null;
  halted: (id: string) => boolean;
  full: (id: string) => boolean;
  /** OpenCode's interrupt of the session's turn, if the host has one. */
  canInterrupt: () => boolean;
  interrupt: (id: string) => Promise<unknown>;
  /** What the cut drops besides the turn: piles, the waiting tact. */
  dropped: (id: string) => void;
  /** An interrupt refused; `last` — no more tries. */
  refused: (id: string, why: string, last: boolean) => void;
  /** The session archived in the harness (`on`) or taken out of the archive (#9256). */
  archive: (id: string, on: boolean, current?: () => boolean) => Promise<void>;
}

/**
 * The session's archive is a stop's own (#9256), process-wide: its session.updated is no end by
 * the archive rule (archive.ts, #11476) — the stop keeps its own end, the client's close included.
 */
export function stopArchived(id: string): boolean {
  const global = globalThis as unknown as Record<string, Set<string> | undefined>;
  return !!global[`${GLOBAL_PREFIX}ArchivedStops`]?.has(id);
}

export function createCuts(d: CutDeps) {
  const cutDone = new Map<string, string>(); // the stops whose turn is cut
  const cutting = new Map<string, string>(); // the stops whose interrupt is in flight
  const cutFails = new Map<string, [string, number]>(); // refused interrupts of those stops
  const retries = new Set<ReturnType<typeof setTimeout>>();
  const waits = new Set<AbortController>(); // the confirmations waiting for outcomes
  // Another location's explicit stand must cancel the archive this instance already started.
  const global = globalThis as unknown as Record<string, Set<string> | undefined>;
  const archived = (global[`${GLOBAL_PREFIX}ArchivedStops`] ??= new Set<string>());

  /**
   * A stopped session's running turn is interrupted, its piles and waiting tact are dropped — once
   * per stop. A refused interrupt is tried again, by a timer and by the next halt, up to CUT_TRIES.
   * An interrupt answers only for its own stop: a stop after a held while the previous stop's
   * interrupt is in flight gets its own interrupt right after it.
   * Prompts OpenCode already took into the session's inbox stay there: the plugin's session domain
   * has no inbox.cancel (@opencode/plugin 2.0.4 through 2.0.28, only the full client has it).
   */
  function cut(id: string): void {
    const gen = d.stopOf(id);
    if (gen === null || cutDone.get(id) === gen || cutting.get(id) === gen) return;
    d.dropped(id);
    if (cutting.has(id)) return; // the previous stop's interrupt is in flight: this one follows it
    const owns = claim(id);
    const current = (): boolean => owns() && d.stopOf(id) === gen;
    const settle = (code: CutOutcome): void => {
      cutDone.set(id, gen);
      if (current()) settled(id, gen, code);
    };
    if (!d.canInterrupt()) return settle("interrupt_missing");
    cutting.set(id, gen);
    void Promise.resolve()
      .then(() => d.interrupt(id))
      .then(
        async () => {
          if (!current()) return;
          cutFails.delete(id);
          // Seat removal is passive; only an order requests archive and bound-client exit.
          if (d.full(id)) {
            archived.add(id);
            try {
              await d.archive(id, true, current);
            } catch (e) {
              if (current()) settle(archivePhase((e as Error).message));
              return;
            }
          }
          if (current()) settle(null);
        },
        (e: Error) => {
          if (!current()) return;
          const was = cutFails.get(id);
          const n = (was?.[0] === gen ? was[1] : 0) + 1;
          cutFails.set(id, [gen, n]);
          d.refused(id, e.message, n >= CUT_TRIES);
          if (n >= CUT_TRIES) return settle("interrupt_refused");
          const t = setTimeout(() => {
            retries.delete(t);
            if (d.halted(id)) cut(id);
          }, CUT_RETRY_MS);
          (t as { unref?: () => void }).unref?.();
          retries.add(t);
        },
      )
      .finally(() => {
        // A displaced instance must not reclaim this same cut on its next sweep.
        if (!owns() && d.stopOf(id) === gen) cutDone.set(id, gen);
        cutting.delete(id);
        if (d.stopOf(id) !== gen) cut(id);
      });
  }

  return {
    cut,
    /**
     * The first refusal among the sessions' cuts, whoever cuts them, once all ended; null — all
     * cut. `ids` is read again once the known ones answered: a session it names anew (a child
     * born during the wait) is waited for too, until the set stands still. `signal` or this
     * instance's stop drops the wait.
     */
    async outcome(ids: () => string[], signal?: AbortSignal): Promise<CutOutcome> {
      const own = new AbortController();
      const off = (): void => {
        waits.delete(own);
        own.abort();
      };
      waits.add(own);
      signal?.addEventListener("abort", off, { once: true });
      if (signal?.aborted) off();
      try {
        const asked = new Set<string>();
        let first: CutOutcome = null;
        for (let next = ids(); next.length; next = ids().filter((id) => !asked.has(id))) {
          for (const id of next) asked.add(id);
          const all = await Promise.all(next.map((id) => outcomeOf(id, d.stopOf, own.signal)));
          for (const code of all)
            if (code !== null && (first === null || (isHaltPhase(first) && !isHaltPhase(code))))
              first = code;
        }
        return first;
      } finally {
        waits.delete(own);
        signal?.removeEventListener("abort", off);
      }
    },
    /**
     * The session is gone or stands again (`stands`): its marks go, whoever waits reads it anew;
     * standing again, it leaves the archive its stop made.
     */
    forget(id: string, stands = false): void {
      cutDone.delete(id);
      cutFails.delete(id);
      if (archived.delete(id) && stands)
        void d.archive(id, false).catch((e: Error) => d.refused(id, e.message, true));
      unsettle(id);
    },
    stop(): void {
      for (const t of retries) clearTimeout(t);
      retries.clear();
      for (const w of waits) w.abort(); // its waits leave the process's registry (cutwait.ts)
      waits.clear();
    },
  };
}
