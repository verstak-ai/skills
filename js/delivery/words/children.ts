// The words of the pulse of a lead's child units (graph @nks/nks-dev, nodes #14774, #14775): which
// of those raised in its name fell, sleeps with nothing to wake it, or was not let go.
import type { Lang } from "../lang.ts";

export interface PulseUnit {
  invite?: number;
  reason?: string;
  until?: string;
  kind: "retry" | "unclear" | "fell" | "asleep" | "unreleased";
  thread?: string;
  title?: string;
  karta?: number;
  room?: string;
  key?: string;
  since: string;
}

export interface ChildrenWords {
  head: () => string;
  unit: (u: PulseUnit) => string;
  more: (n: number) => string;
  hand: () => string;
  /** command — the command that prints the whole pulse. */
  whole: (command: string) => string;
  status: (lead: string, units: string) => string;
}

const name = (u: PulseUnit): string =>
  [
    u.title && `"${u.title}"`,
    u.thread && `bb ${u.thread}`,
    !u.title && u.karta !== undefined && `role #${u.karta}`,
  ]
    .filter(Boolean)
    .join(", ");

export const CHILDREN: Readonly<Record<Lang, ChildrenWords>> = {
  en: {
    head: () => "[verstak · your child units] These need your hand:",
    unit: (u) => {
      const at = `since ${u.since}`;
      const work = u.room ? `, case ${u.room}, key "${u.key ?? ""}"` : "";
      if (u.kind === "retry" || u.kind === "unclear") {
        const launch = `case ${u.room}, invitation ${u.invite}: ${u.reason} (${at})`;
        return u.kind === "retry"
          ? `${launch}. Retry pending until ${u.until}. Do not duplicate the launch.`
          : `${launch}. Launch uncertain. Check the seat and thread before calling again.`;
      }
      if (u.kind === "fell")
        return `fell: ${name(u)}${work} — its turn ended in an error, its share is open, ${at}`;
      if (u.kind === "asleep")
        return `asleep with nothing to wake it: ${name(u)}${work} — holds what it took and waits for nobody, ${at}`;
      return `not let go: ${name(u)} — opened under your thread without a role's call, its turn is over, ${at}`;
    },
    more: (n) => `… and ${n} more`,
    hand: () =>
      "Nudge the fallen and the sleeping by a word to its seat or role in its case. Accept the one not let go and put it out (seat, thread, child case) only if you raised it: a person may have opened such a thread too.",
    whole: (command) => `The whole pulse: ${command}`,
    status: (lead, units) => `units of lead ${lead}: ${units}`,
  },
};
