// The start ritual's and the memory guard's words (graph @nks/nks-dev, nodes #9319, #12883), kept
// apart from the prepare dictionary so the standalone hook bundles stay small.
import type { Lang } from "../lang.ts";

/** The binding's addresses the start word names; the graph always. */
export interface PrepareAddr {
  graph: string;
  holon?: string;
  role?: string;
}

export interface RitualStartWords {
  start: (a: PrepareAddr) => string;
  guard: (graph: string, section?: string | null, layout?: string | null) => string;
}

export const RITUAL_START: Readonly<Record<Lang, RitualStartWords>> = {
  en: {
    start: ({ graph, holon, role }) =>
      `Load the verstak skill (/verstak) and run its Start section before anything else. Binding (.verstak.yaml): graph ${graph}${holon ? `, holon #${holon}` : ""}${role ? `, role #${role}` : ""}.`,
    guard: (graph, section = "Persistence") =>
      `BLOCKED: local agent memory is forbidden entirely, not by category (AGENTS.md${section ? `, ${section}` : ""}). Route the fact: code facts and commands → AGENTS.md; this repo's rules, project state, servers and dated duties → the project graph ${graph}; a user-scoped fact no project owns → personal mind through the minding method of the verstak skill. This dir stays frozen: nothing is written here.`,
  },
};
