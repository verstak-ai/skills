// Words about the mode of raised agents: carefully, or without confirmations (graph @nks/nks-dev,
// nodes #14850, #14852, #14853). The mode's line is one on every surface; its command is the person's.
import type { Lang } from "../lang.ts";
import { envName } from "../product.ts";

export interface OrchestraAutoWords {
  /** The careful mode; on — the command the person types themselves. */
  careful: (on: string) => string;
  /** by — whose word took the confirmations away; off — the command that returns them. */
  auto: (by: "terminal" | "variable" | "inherited" | "command", off: string) => string;
  /** A status line: harnesses of the descriptions that are not raised without the permission. */
  needs: (harnesses: string) => string;
  /** A status line: modes of the descriptions the machine does not give without the permission. */
  held: (modes: string) => string;
  /** A status line: how many runs were born in the other mode. */
  other: (runs: number) => string;
  /** The price of the step — said before the write. */
  price: () => string;
  notAdmitted: (on: string) => string;
  fromNext: () => string;
  /** The permission is written while raising is off. */
  whileOff: (on: string) => string;
  /** The reasoning of widening the bridge's own card by harnesses without a careful mode. */
  widenReason: () => string;
  widened: (launcher: string, seq: string, harnesses: string) => string;
}

const VARIABLE = envName("ORCHESTRA_AUTO");

export const ORCHESTRA_AUTO: Readonly<Record<Lang, OrchestraAutoWords>> = {
  en: {
    careful: (on) =>
      `Raised agents on this machine work carefully and may stop to wait for a person's confirmation. Only the person can let them work without confirmations, by typing at a terminal: ${on}`,
    auto: (by, off) =>
      `Raised agents on this machine work without confirmations (${
        {
          terminal: "permitted by the person at a terminal",
          variable: `permitted by the variable ${VARIABLE} of the daemon`,
          inherited: "inherited: they were raised so before this setting existed",
          command: "permitted by command",
        }[by]
      }). To return to the careful mode: ${off}`,
    needs: (harnesses) =>
      `not raised without this permission — no careful mode can be set for them: ${harnesses}`,
    held: (modes) =>
      `the launcher's card names a wider mode than permitted, the agents go carefully: ${modes}`,
    other: (runs) =>
      `runs still going in the other mode: ${runs} — only new ones are born in this one`,
    price: () =>
      "The price: a call of a role from your account will be carried out on this machine without confirmations — the agents edit files and run commands by themselves.",
    notAdmitted: (on) =>
      `not permitted, nothing is written: only the person can take the confirmations away, by typing at a terminal: ${on} (or ${VARIABLE}=1 in the daemon's environment). An agent does not take this step — hand the person this command`,
    fromNext: () =>
      "in force from the next launch; agents already raised finish in the mode they have",
    whileOff: (on) =>
      `the orchestrator itself is off now, no agent is raised; to switch it on: ${on}`,
    widenReason: () =>
      "the person let the raised agents of this machine work without confirmations: the bridge's card got the harnesses that have no careful mode",
    widened: (launcher, seq, harnesses) =>
      `launcher ${launcher} (${seq}) widened by the person's permission: ${harnesses}`,
  },
};
