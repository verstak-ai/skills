// What a session was already given (graph @nks/nks-dev, node #14597): by graph, number and version.
// The same record is not said twice, a changed one is said again, a compaction starts the count anew.
import type { AgentRecord } from "./agentrecords.ts";

export interface Given {
  /** The records not given yet, or given in an older version; reading them is not giving. */
  fresh: (records: readonly AgentRecord[]) => AgentRecord[];
  /** The records went into the agent's turn. */
  note: (records: readonly AgentRecord[]) => void;
  forget: () => void;
}

const keyOf = (r: AgentRecord): string => `${r.realm}#${r.seq}`;

export function createGiven(): Given {
  const versions = new Map<string, number>();
  return {
    fresh: (records) => records.filter((r) => (versions.get(keyOf(r)) ?? 0) < r.version),
    note(records) {
      for (const r of records)
        versions.set(keyOf(r), Math.max(r.version, versions.get(keyOf(r)) ?? 0));
    },
    forget: () => versions.clear(),
  };
}
