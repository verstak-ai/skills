// The machine's shared store of records for agents (graph @nks/nks-dev, nodes #14597, #11351): the
// daemon holds one, so the sessions of the machine make one read per term and not one each. A search
// names the nodes with their versions; a card is read only for a new or changed one. The graph silent —
// the former records stand; none yet — null, which is "unread", not "no rules".
import { MIND_ROW, tool } from "../delivery/index.ts";
import { AGENTS_SLICE, FORMER_AGENTS_SLICES } from "../delivery/stages.ts";
import { type AgentRecord, recordOf, type RecordSource, touchedOf } from "./agentrecords.ts";
import { type Listed, type Machines, readMachines } from "./machines.ts";
import type { MindCall } from "./mindslice.ts";

/** What marks the holon of the human's machine (#14832). */
const MACHINE = "kind:machine";

/** The other modes of each axis: the server drops the inactive before it cuts the page (#14515). */
export const ACTIVE_MODES = {
  epistemic_mode: "pratyakshita,anumita,pramanita,kalpita",
  ontic_mode: "vartamana,anagata",
  volitive_mode: "chanda,adhimoksha,upeksha",
};
/**
 * The inactive as a row of a search prints them: refuted (Bd), past/construct/lost (At/Vk/Ns),
 * deprecated/released (Vi/Vs).
 */
export const INACTIVE =
  /\b(?:Bd\/[A-Z][a-z]\/[A-Z][a-z]|[A-Z][a-z]\/(?:At|Vk|Ns)\/[A-Z][a-z]|[A-Z][a-z]\/[A-Z][a-z]\/(?:Vi|Vs))\b/;

export interface Source {
  kind: RecordSource;
  /** The graph's full address. */
  realm: string;
  /** The holon's number; the human's own graph is read whole. */
  holon?: string;
  /** Only the holon's own nodes, without those of its parts. */
  own?: boolean;
}

export interface AgentStore {
  read: (call: MindCall, source: Source) => Promise<AgentRecord[] | null>;
  /** The last read of the source was not whole: some of its records are not here. */
  partial: (source: Source) => boolean;
}

const PAGE = 100;
const MAX_PAGES = 10;
const PARALLEL = 4;
const TTL_MS = 10 * 60_000;
const RETRY_MS = 60_000;
/** Past the term the former records still answer at once while they are read anew: a hook waits 300 ms. */
const STALE_MS = 60 * 60_000;

type Seen = Map<string, { version: number; record: AgentRecord | null; touched: string[] }>;
interface Entry {
  records: AgentRecord[] | null;
  seen: Seen;
  until: number;
  /** The last read was whole: a half-read one is waited for, never served as the former. */
  whole: boolean;
  flight: Promise<AgentRecord[] | null> | null;
}

/** A source as this read asks for it: `member` — the server itself gives only what lies in the holon. */
interface Asked extends Source {
  member: boolean;
}

const scopeOf = (s: Asked): Record<string, unknown> => ({
  ...(s.holon ? { context_holon: `#${s.holon.replace(/^#/, "")}` } : {}),
  ...(s.holon && s.member ? { membership: "own" } : {}),
  ...(s.own ? { transitive: false } : {}),
});

const queriesOf = (s: Asked): Record<string, unknown>[] => {
  const scope = scopeOf(s);
  const slices = s.kind === "mind" ? [AGENTS_SLICE, ...FORMER_AGENTS_SLICES] : [AGENTS_SLICE];
  const marked = { ...scope, attrs_filter: `slice:${slices.join(",")}` };
  return s.kind === "standards"
    ? [marked, { ...scope, node_type: "phenomenon", given_as: "grundsatz" }]
    : [marked];
};

/** Every node the query names, with its version; a refusal throws. */
async function listed(
  call: MindCall,
  realm: string,
  query: Record<string, unknown>,
): Promise<Listed[]> {
  const out: Listed[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const got = await call(tool("search"), {
      realm,
      q: "",
      limit: PAGE,
      ...ACTIVE_MODES,
      ...query,
      ...(page ? { offset: page * PAGE } : {}),
    });
    if (got.isError) throw new Error(got.text);
    const rows = got.text.split("\n").flatMap((l): Listed[] => {
      const m = MIND_ROW.exec(l);
      const version = /\bv(\d+)\b/.exec(m?.[3] ?? "")?.[1];
      return m && version ? [[m[2], Number(version), INACTIVE.test(m[3])]] : [];
    });
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

/** Laid into turns at all: the verifier reads the ways of its stage itself. */
const isFed = (r: AgentRecord): boolean => r.stage !== "verify";

/**
 * Those of the records that lie in the holon: a search without membership (#14840) counts a kriya as
 * the holon's by any phenomenon it touches, the applied too (#14630).
 */
async function lyingIn(call: MindCall, s: Asked, seqs: string[], seen: Seen): Promise<string[]> {
  const way = (seq: string): boolean => {
    const record = seen.get(seq)?.record;
    return record?.type === "kriya" && isFed(record);
  };
  if (!s.holon || s.member || !seqs.some(way)) return seqs;
  const rows = await listed(call, s.realm, { ...scopeOf(s), node_type: "phenomenon" });
  const own = new Set(rows.map(([seq]) => seq));
  return seqs.filter((seq) => !way(seq) || seen.get(seq)?.touched.some((x) => own.has(x)));
}

/** Those let go are asked for too: a machine that is gone still names its records. */
const ANY_MODES = { epistemic_mode: undefined, ontic_mode: undefined, volitive_mode: undefined };

const machinesOf = (call: MindCall, s: Asked, seen: Seen): Promise<Machines> =>
  readMachines({
    holons: () =>
      listed(call, s.realm, {
        node_type: "holon",
        attrs_filter: MACHINE,
        ...ANY_MODES,
      }),
    card: async (seq) => {
      const card = await call(tool("look"), { realm: s.realm, node_id: `#${seq}` });
      if (card.isError) throw new Error(card.text);
      return card.text;
    },
    async records(holon) {
      const at = { ...s, holon };
      const [marked] = queriesOf(at);
      const rows = await listed(call, s.realm, marked);
      return lyingIn(
        call,
        at,
        rows.map(([seq]) => seq),
        seen,
      );
    },
  });

export function createAgentStore(
  o: {
    now?: () => number;
    ttlMs?: number;
    retryMs?: number;
    staleMs?: number;
    /** The asking session's search tool takes `membership`; a server that does not drops it silently. */
    takesMembership?: () => boolean;
  } = {},
): AgentStore {
  const now = o.now ?? Date.now;
  const entries = new Map<string, Entry>();

  async function refresh(call: MindCall, from: Source, e: Entry): Promise<AgentRecord[] | null> {
    const s: Asked = { ...from, member: o.takesMembership?.() ?? false };
    let whole = true;
    try {
      const nodes = new Map<string, number>();
      for (const q of queriesOf(s))
        for (const [seq, v] of await listed(call, s.realm, q)) nodes.set(seq, v);
      const seen: Seen = new Map();
      const todo: [string, number][] = [];
      for (const [seq, version] of nodes) {
        const had = e.seen.get(seq);
        // Set before the cards arrive: the order of the search stays the order of the records.
        seen.set(seq, had ?? { version: 0, record: null, touched: [] });
        if (had?.version !== version) todo.push([seq, version]);
      }
      const worker = async (): Promise<void> => {
        for (let job = todo.shift(); job; job = todo.shift()) {
          const [seq, version] = job;
          const card = await call(tool("look"), { realm: s.realm, node_id: `#${seq}` }).catch(
            () => null,
          );
          const record = card && !card.isError ? recordOf(card.text, s.realm, s.kind) : undefined;
          if (!card || record === undefined) whole = false;
          else {
            const touched = record?.type === "kriya" ? touchedOf(card.text) : [];
            seen.set(seq, { version, record, touched });
          }
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, worker));
      e.seen = seen;
      const lying = await lyingIn(call, s, [...seen.keys()], seen);
      // Read anew each term: a machine renamed or a record moved leaves the record's version as it was.
      const machines = s.kind === "mind" && seen.size ? await machinesOf(call, s, seen) : null;
      e.records = lying.flatMap((seq) => {
        const record = seen.get(seq)?.record;
        if (!record) return [];
        // The record's own name is older than its holon's, but it does not outlive a machine that is gone.
        const lies = machines?.get(seq);
        const hosts = lies?.every((host) => !host) ? lies : (record.hosts ?? lies);
        return [hosts ? { ...record, hosts } : record];
      });
    } catch {
      whole = false;
    }
    e.whole = whole;
    e.until = now() + (whole ? (o.ttlMs ?? TTL_MS) : (o.retryMs ?? RETRY_MS));
    return e.records;
  }

  const keyOf = (s: Source): string =>
    [s.kind, s.realm, s.holon ?? "", s.own ? "own" : "all"].join("\n");

  return {
    partial: (s) => entries.get(keyOf(s))?.whole === false,
    async read(call, s) {
      const key = keyOf(s);
      let e = entries.get(key);
      if (!e) {
        e = {
          records: null,
          seen: new Map(),
          until: Number.NEGATIVE_INFINITY,
          whole: false,
          flight: null,
        };
        entries.set(key, e);
      }
      const entry = e;
      const stale = entry.whole && now() < entry.until + (o.staleMs ?? STALE_MS);
      if (!entry.flight && now() >= entry.until)
        entry.flight = refresh(call, s, entry).finally(() => {
          entry.flight = null;
        });
      return entry.flight && !stale ? entry.flight : entry.records;
    },
  };
}
