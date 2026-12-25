// What the person hears of the orchestrator's default (graph @nks/nks-dev, node #14646): the
// status lines — whose word switched it on, the launchers this machine has, the harnesses the
// default leaves out, the way out — and one line of a stand answer, once per machine.
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { CFG } from "./config.ts";
import { modeLine } from "./orchestra-auto-words.ts";
import { offCommand, onByDefault } from "./orchestra-default.ts";
import { LAUNCHER_DEFAULTS } from "./orchestra-defaults.ts";
import { envAdmitted, readOrchestraFlag } from "./orchestra-flag.ts";
import { harnessRefusal } from "./orchestra-harnesses.ts";
import { isOrchestraLaunch } from "./orchestra-launch.ts";
import { type Adapter, HARNESS_ADAPTER } from "./orchestra-launcher-types.ts";
import { claimTold, readMemory, type Settled } from "./orchestra-memory.ts";
import { automaticSeat } from "./seatorigin.ts";
import { log } from "./streams.ts";

/** The harnesses the adapter raises and the table of defaults does not offer; beside the bridge's
 * own — what only Orca raises, for the default never describes Orca. */
const leftOut = (adapter: Adapter): string[] =>
  Object.keys(HARNESS_ADAPTER).flatMap((h) => {
    if (adapter === "bridge" && HARNESS_ADAPTER[h] === "orca") return [`${h} (Orca)`];
    return harnessRefusal(adapter, h) || LAUNCHER_DEFAULTS.offers[adapter][h] ? [] : [h];
  });

export function defaultStatus(authDir: string): string[] {
  const flag = readOrchestraFlag(authDir);
  if (!flag?.on) return [];
  const w = words(ORCHESTRA);
  const settled = (Object.entries(readMemory(authDir).settled) as [Adapter, Settled][]).filter(
    ([, s]) => !s.gone,
  );
  const out = [
    ...new Set(
      settled
        .filter(([, s]) => s.auto)
        .flatMap(([adapter, s]) => leftOut(adapter).filter((h) => !s.widened?.includes(h))),
    ),
  ];
  const word = flag.consent?.by;
  const by = envAdmitted() && word !== "terminal" ? "variable" : word;
  return [
    ...(by ? [w.statusBy(by, offCommand(authDir))] : []),
    ...(settled.length ? [w.statusLaunchers(settled.map(([, s]) => s.launcher).join(", "))] : []),
    ...(out.length ? [w.statusLeftOut(out.join(", "))] : []),
  ];
}

/** The line for the agent that stood by its own call; null — said already, or nobody to tell:
 * a seating no model reads, a subagent, a run of the orchestrator itself. */
export function defaultNotice(key: string | null): string | null {
  const { authDir, satellite } = CFG;
  if (!authDir || satellite || automaticSeat() || isOrchestraLaunch(key)) return null;
  if (!onByDefault(authDir)) return null;
  try {
    if (!claimTold(authDir)) return null;
  } catch (e) {
    log(`the orchestrator's default is not told, its mark is not kept: ${(e as Error).message}`);
    return null;
  }
  return `${words(ORCHESTRA).defaultNotice(offCommand(authDir))}\n${modeLine(authDir)}`;
}
