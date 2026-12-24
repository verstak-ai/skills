// What a session was already given (graph @nks/nks-dev, node #14597): by graph, number and version.
// The same record is not said twice, a changed one is said again, a compaction starts the count anew.
import type { AgentRecord } from "./agentrecords.ts";

export interface Given {
  /** The records not given yet, or given in an older version; reading them is not giving. */
  fresh: (records: readonly AgentRecord[]) => AgentRecord[];
  /** The records went into the agent's turn. */
  note: (records: readonly AgentRecord[]) => void;
  /** The count as it goes to another bridge of the same session, and one row of it taken there. */
  list: () => [string, number][];
  take: (key: string, version: number) => void;
  forget: () => void;
}

const keyOf = (r: AgentRecord): string => `${r.realm}#${r.seq}`;

/**
 * `canon` — a graph's full address where it is known by now: a session may read by a short address
 * first and by the full one once some call has linked them, and it is the same record.
 */
export function createGiven(canon: (realm: string) => string = (r) => r): Given {
  const versions = new Map<string, number>();
  const take = (key: string, version: number): void =>
    void versions.set(key, Math.max(version, versions.get(key) ?? 0));
  const same = (key: string): string => {
    const at = key.lastIndexOf("#");
    return `${canon(key.slice(0, at))}${key.slice(at)}`;
  };
  return {
    fresh(records) {
      const known = new Map<string, number>();
      for (const [key, v] of versions) known.set(same(key), Math.max(v, known.get(same(key)) ?? 0));
      return records.filter((r) => (known.get(same(keyOf(r))) ?? 0) < r.version);
    },
    note: (records) => records.forEach((r) => take(keyOf(r), r.version)),
    list: () => [...versions],
    take,
    forget: () => versions.clear(),
  };
}
