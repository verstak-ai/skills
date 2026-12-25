// The one line of the raised agents' permission mode (graph @nks/nks-dev, nodes #14850, #14852):
// how they are raised on this machine and the one command that changes it. The installation, the
// status, the stand's notice, `orchestra on` and a refusal for want of the permission say it alike.
import { ORCHESTRA_AUTO } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { autoBy, autoPermitted } from "./orchestra-auto.ts";
import { orchestraCommand } from "./orchestra-default.ts";
import type { Launchers } from "./orchestra-launcher-types.ts";
import { withheldModes } from "./orchestra-modes.ts";
import { LIVE, readRuns } from "./orchestra-runs.ts";

/** The command the person types themselves. */
export const autoCommand = (to: "on" | "off", authDir: string): string =>
  orchestraCommand(`auto ${to}`, authDir);

export function modeLine(authDir: string): string {
  const w = words(ORCHESTRA_AUTO);
  const by = autoBy(authDir);
  return by ? w.auto(by, autoCommand("off", authDir)) : w.careful(autoCommand("on", authDir));
}

/** What the descriptions, as last read, would do without the permission; the daemon's memory. */
const cards = new Map<string, { needs: string[]; held: string[] }>();
export function noteCards(authDir: string, ls: Launchers): void {
  const all = [...ls.own.values()].map((l) => ({ name: l.launcher, ...withheldModes(l) }));
  const named = (of: "needs" | "held"): string[] =>
    all.flatMap((c) => (c[of].length ? [`${c.name} (${c[of].join(", ")})`] : []));
  cards.set(authDir, { needs: named("needs"), held: named("held") });
}

/** The lines of status: the mode, what it holds back, and the runs born in the other one. */
export function modeStatus(authDir: string): string[] {
  const w = words(ORCHESTRA_AUTO);
  const permitted = autoPermitted(authDir);
  const { needs = [], held = [] } = permitted ? {} : (cards.get(authDir) ?? {});
  const other = Object.values(readRuns(authDir)).filter(
    (r) =>
      (LIVE.includes(r.state) || r.state === "dormant") &&
      r.permission &&
      // Born before the switch; one narrowed by its own card was not changed by it.
      r.permission.turns &&
      r.permission.permitted !== permitted,
  ).length;
  return [
    modeLine(authDir),
    ...(needs.length ? [w.needs(needs.join("; "))] : []),
    ...(held.length ? [w.held(held.join("; "))] : []),
    ...(other ? [w.other(other)] : []),
  ];
}
