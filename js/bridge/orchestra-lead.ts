// The leading half of one tact (graph @nks/nks-dev, nodes #7513, #5042, #9957; decisions of
// case №4050): fold the raised tape into the registry, read the complete demands snapshot, settle
// closed stops (our own and someone else's stop on demand of our seat — orchestra-foreign.ts),
// extinguish empty compositions of our own launches, raise what the human's
// launcher descriptions answer — those the machine lacks are written first (orchestra-autoreg.ts).
// The timer's tact with nothing to raise leaves the descriptions unread (orchestra-descriptions.ts).
// A graph the tact or the snapshot did not read is held alone —
// no call of it raised, no stop of it ordered — and the fully read graphs are led (#8202); an
// error of no graph acts on nothing; without the machine's consent nothing is raised or
// extinguished.
import { ORCHESTRA, type OrchestraWords } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import type { OpenOrder } from "./demand-rows.ts";
import { registrationDue, registrationUnread } from "./orchestra-autoreg.ts";
import { bindParents } from "./orchestra-bb-parents.ts";
import { archiveEndedBb } from "./orchestra-bb-proc.ts";
import { stepChildren } from "./orchestra-children.ts";
import { readDemands, type TactInvites } from "./orchestra-demands.ts";
import { descriptions, wanted } from "./orchestra-descriptions.ts";
import { dormantFromEnds, stepDormant } from "./orchestra-dsh-dormant.ts";
import { foreignStops } from "./orchestra-foreign.ts";
import { bindOwnSeats } from "./orchestra-headless-seat.ts";
import { judgedRows, judging, rereadLater } from "./orchestra-judged.ts";
import type { Launchers } from "./orchestra-launchers.ts";
import type { DefaultScope } from "./orchestra-pass.ts";
import { closeEnded, expireLaunches, foldTape, quench, settleStops } from "./orchestra-quench.ts";
import { quietRows, raiseRows } from "./orchestra-raise.ts";
import { reapOwn } from "./orchestra-reap.ts";
import { markAbsent } from "./orchestra-reap-absent.ts";
import { type Held, noHeld, type SeatHolder } from "./orchestra-reap-held.ts";
import { flushRefusals } from "./orchestra-refusal-store.ts";
import {
  accountOfLaunchers,
  caseRefuser,
  refuseCall,
  refusedAlready,
  refuseTaken,
} from "./orchestra-refuse.ts";
import { relaunchRuns } from "./orchestra-relaunch.ts";
import { roleRefusal } from "./orchestra-role.ts";
import { readRuns, type Run, syncClosed, writeRuns } from "./orchestra-runs.ts";
import { takeBackRows, withoutRealms } from "./orchestra-runs-delta.ts";
import type { TactFailure } from "./orchestra-scope.ts";
import {
  type Reading,
  readTape,
  realmCanon,
  type TactAct,
  type TactRead,
} from "./orchestra-tact.ts";
import { takeCall } from "./orchestra-take.ts";
import { cleanupEndedTrees } from "./orchestra-tree-clean.ts";
import { endUnseated } from "./orchestra-unseated.ts";

const w = (): OrchestraWords => words(ORCHESTRA);

export function leadAct(
  authDir: string,
  base: string,
  token: string,
  mcpUrl: string,
  admitted: boolean,
  held: Held = noHeld,
  seats?: () => SeatHolder[],
  scope: Promise<DefaultScope> = Promise.resolve(null),
  /** Nobody asked for this tact: mind is read only for what it has to do (#14681). */
  timer = false,
): TactAct {
  // Without consent the tape is not folded, so its cursors hold: the signals of our own
  // launches wait for the consent's return instead of being lost (#7514, #8202).
  return async (reads, boundary, gone, invited, failed) => {
    if (!admitted) return { said: [w().leadNotAdmitted()], hold: true };
    const unled: TactFailure[] = [];
    const seen: Reading = {};
    const said = await lead(reads, boundary, unled, seen, failed ?? [], gone, invited);
    return { said, held: unled, ...seen };
  };
  async function lead(
    reads: TactRead[],
    boundary: string[],
    unled: TactFailure[],
    seen: Reading,
    failed: string[],
    gone?: { gone: boolean },
    invited?: TactInvites,
  ): Promise<string[]> {
    flushRefusals(authDir);
    // The leading half's start: the terminal-absent check starts nothing 10 s past it.
    const begun = Date.now();
    const disk = readRuns(authDir);
    let runs = disk;
    const fold = (skip: Set<string>): void => {
      for (const r of reads)
        if (!skip.has(r.realm)) foldTape(r.realm, r.signals as Record<string, unknown>[], runs);
    };
    const said: string[] = [];
    try {
      const owned: OpenOrder[] = [];
      const read = reads.map((r) => r.realm);
      const demands = await readDemands(base, token, read, read, undefined, owned, invited);
      // A graph's own error holds that graph alone (#8202); an error of no graph — the orders,
      // the connection, the snapshot — or no graph left whole leaves nothing to lead.
      for (const e of demands.errors)
        if (e.realm) unled.push({ realm: e.realm, code: `${e.source}:${e.code}` });
      const unread = new Set([...failed, ...unled.map((h) => h.realm)]);
      if (demands.errors.some((e) => !e.realm) || unled.length === read.length) {
        fold(unread);
        said.push(
          w().leadIncomplete(demands.errors.map((e) => `${e.source}:${e.code}`).join(", ")),
        );
        return said;
      }
      // A graph not read is frozen for the whole tact: its rows are out of sight of every step
      // below — no expiry, stop, reap, close, cleanup or continuation — and lie as they lay.
      runs = withoutRealms(authDir, disk, unread);
      fold(unread);
      const frozen = Object.entries(disk).filter(([, r]) => unread.has(r.realm));
      const led = boundary.filter((r) => !unread.has(r));
      demands.start = demands.start.filter((row) => !unread.has(String(row.realm)));
      // An order put between the open-orders read above and this one is absent from `owned`:
      // the run it marks stopping now waits for the next tact's read (review of №4050 [105]).
      // An order naming a frozen seat is read again next tact, not consumed.
      const frozenSeats = new Set(
        frozen.map(([, r]) => r.standing_id).filter((s): s is string => !!s),
      );
      const foreign = await foreignStops(authDir, base, token, runs, frozenSeats);
      said.push(...foreign.said);
      if (seats) await bindOwnSeats(runs, seats);
      said.push(...(await endUnseated(authDir, base, token, runs, gone)));
      said.push(...(await expireLaunches(runs, gone, undefined, undefined, held)));
      said.push(...settleStops(runs, owned, foreign.fresh));
      // A dsh run the tact just ended sleeps when its case stays open (#10995) — before any
      // write, so the tree cleanup below sees a dormant row, not an ended one.
      await dormantFromEnds(base, token, runs, boundary);
      const cursorOf = (realm: string): string | null =>
        reads.find((r) => r.realm === realm)?.cursor ?? null;
      said.push(
        ...(await quench(
          authDir,
          base,
          token,
          runs,
          (realm) => readTape(base, token, realm, cursorOf(realm)),
          gone,
        )),
      );
      syncClosed(runs, readRuns(authDir));
      said.push(...(await reapOwn(authDir, runs, gone, undefined, undefined, undefined, held)));
      said.push(...(await markAbsent(runs, gone, undefined, held, undefined, undefined, begun)));
      said.push(...(await closeEnded(runs, gone, undefined, held)));
      if (gone?.gone) return said;
      writeRuns(authDir, runs);
      if (await archiveEndedBb(runs)) writeRuns(authDir, runs);
      await cleanupEndedTrees(authDir, runs);
      bindParents(authDir, demands.start, runs, seats?.() ?? [], led);
      const area = await scope;
      const cards = descriptions(authDir, mcpUrl, token, said, seen);
      const need = !timer || wanted(authDir, demands.start, runs, area, led);
      let launchers: Launchers | null = null;
      if (need || (await registrationDue(authDir)))
        try {
          launchers = await cards();
        } catch (e) {
          said.push(w().leadNoLaunchers((e as Error).message));
          rereadLater(authDir);
          if (need) return said;
          registrationUnread(authDir);
        }
      if (gone?.gone) return said;
      if (launchers) await raise(demands.start, launchers, runs, area, led, frozen, said, gone);
      else said.push(...quietRows(authDir, demands.start, runs, area));
      seen.hanging = judgedRows(authDir, demands.start, runs).length;
      // The dormant rows take their turn after the new calls: a word in the case wakes the
      // continuation, a closed case or a passed window ends the sleep (#10995).
      said.push(
        ...(await stepDormant(
          authDir,
          base,
          token,
          runs,
          launchers ?? cards,
          gone,
          undefined,
          undefined,
          led,
        )),
      );
      writeRuns(authDir, runs);
      if (await archiveEndedBb(runs)) writeRuns(authDir, runs);
      await cleanupEndedTrees(authDir, runs);
      if (!gone?.gone) await stepChildren(authDir, base, token, runs, seats?.() ?? [], led);
      writeRuns(authDir, runs);
      return said;
    } finally {
      writeRuns(authDir, runs);
    }
  }
  /** What needs the descriptions: the launches to go again, the new calls, the refusals to name. */
  async function raise(
    start: Record<string, unknown>[],
    ls: Launchers,
    runs: Record<string, Run>,
    area: DefaultScope,
    led: string[],
    frozen: [string, Run][],
    said: string[],
    gone?: { gone: boolean },
  ): Promise<void> {
    const canon = realmCanon(base, token);
    const account = accountOfLaunchers(ls);
    const post = refuseCall(base, token);
    const take = takeCall(base, token);
    const role = (row: Record<string, unknown>): Promise<string | null> =>
      roleRefusal(base, token, row, Object.values(runs));
    const refuse = caseRefuser(account, post, authDir, base);
    const judged = judging(authDir, runs, (row, code) =>
      refusedAlready(row, code, account, authDir, base),
    );
    // A frozen graph's live rows still hold their launchers' limit slots: in sight while
    // raising (never written — out of this view's delta), out of sight again after it.
    for (const [key, r] of frozen) runs[key] ??= r;
    const unread = new Set(frozen.map(([, r]) => r.realm));
    try {
      // A launch that never started goes again by its own row, before any new call.
      const gates = { ls, role, canon, take, led, scope: area };
      said.push(...(await relaunchRuns(authDir, runs, gates, unread, gone)));
      said.push(
        ...(await raiseRows(
          authDir,
          start,
          ls,
          runs,
          canon,
          role,
          area,
          gone,
          take,
          refuse,
          judged,
        )),
      );
    } finally {
      takeBackRows(runs, frozen);
    }
    // A launch refused after its take names its code in the case too (#12929).
    await refuseTaken(runs, account, post, led, authDir, base);
  }
}
