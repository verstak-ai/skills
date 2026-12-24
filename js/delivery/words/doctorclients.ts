// The words of doctor's summary of this machine's clients (graph @nks/nks-dev, node #14823). The ids,
// states, parts and kinds are the contract and live in the core's js/cli/doctorclients.ts; here is
// only what a person reads.
import type { Lang } from "../lang.ts";

type State = "absent" | "found" | "partial" | "connected" | "duplicate" | "unread";
type Part = "bridge" | "hooks" | "skills";

export interface DoctorClientsWords {
  header: (clients: string) => string;
  state: (s: State) => string;
  part: (p: Part) => string;
  missing: (parts: string) => string;
  /** why — `format`, `sqlite` or the code of the read error. */
  unread: (path: string, why: string) => string;
  live: (live: boolean | null) => string;
  desktopSkills: () => string;
  section: (id: string) => string;
}

const STATE: Record<State, string> = {
  absent: "no program",
  found: "the program is here, it has no Verstak bridge",
  partial: "connected in part",
  connected: "the whole connection is recorded",
  duplicate: "more than one bridge, keep one",
  unread: "the settings were not read",
};
const PART: Record<Part, string> = { bridge: "bridge", hooks: "hooks", skills: "skills" };

export const DOCTOR_CLIENTS: Readonly<Record<Lang, DoctorClientsWords>> = {
  en: {
    header: (clients) =>
      `clients of this machine, by their files (${clients}; this list checks no other):`,
    state: (s) => STATE[s],
    part: (p) => PART[p],
    missing: (parts) => `missing: ${parts}`,
    unread: (path, why) =>
      why === "format"
        ? `${path}: an unknown format`
        : why === "sqlite"
          ? `${path}: the database did not read`
          : `${path}: unreadable (${why})`,
    live: (live) =>
      live === null
        ? "a live session: unknown"
        : live
          ? "a live session: yes"
          : "no live session now",
    desktopSkills: () => "the person uploads its skill, files do not show it",
    section: (id) => `what to do — SETUP.md, "Check every client", row ${id}`,
  },
};
