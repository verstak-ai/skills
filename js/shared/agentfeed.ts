// The word a stage of work brings to the agent (graph @nks/nks-dev, node #14597): the records of the
// folder's holon with its parts, of the holons above it and of the graph's standards by their own,
// and of the human's mind — those not given yet, each whole, as many as one answer of the harness
// holds. The rest waits for the next word. No record, no place or a silent graph — null.
import { AGENT_RECORDS, MIND_ROW, tool } from "../delivery/index.ts";
import { type Stage, START_KRIYA } from "../delivery/stages.ts";
import type { Given } from "./agentgiven.ts";
import { type AgentRecord, pickFor } from "./agentrecords.ts";
import { ACTIVE_MODES, type AgentStore, INACTIVE, type Source } from "./agentstore.ts";
import { words } from "./lang.ts";
import type { MindCall } from "./mindslice.ts";
import { aheadOf, type Picked } from "./stagesahead.ts";
import { isThisHost } from "./thishost.ts";

/** OpenCode cuts a tool's answer at 30 KB: the word leaves room for the answer. */
export const WORD_BYTES = 20_000;
const CHAIN_MS = 10 * 60_000;
const CHAIN_RETRY_MS = 60_000;

export interface StageAsk {
  call: MindCall;
  /** The folder's binding; none — only the human's own records. */
  place: { realm: string; holon: string } | null;
  /** The full address of the human's own graph; none — null. */
  mind: string | null;
  stage: Stage;
  /** The stages this harness can tell. */
  can: ReadonlySet<Stage>;
  given: Given;
  limit?: number;
  /** The word stops a call: a record too long for it is named, so the call does not go without it. */
  stops?: boolean;
  /** Only the records no word holds: they are to be read at their node before even an edit. */
  longOnly?: boolean;
  startKriya?: "body" | "name";
  /** Told of the sources the graph did not give whole. */
  onUnread?: (sources: Source[]) => void;
  /** Told what the stage has at all, given or not, and what the stages ahead have. */
  onPicked?: (picked: Picked) => void;
  /** Told how many records of the stage were withheld as another machine's, by its name (#14836). */
  onForeign?: (byHost: Record<string, number>) => void;
}

export interface StageWord {
  /** Empty — nothing of what is left goes into a word of this size. */
  text: string;
  /** To be noted as given once the word has gone into the turn; a record only named is not here. */
  laid: AgentRecord[];
  /** How many of the stage wait for the next word. */
  left: number;
}

export interface Feed {
  word: (ask: StageAsk) => Promise<StageWord | null>;
}

const size = (s: string): number => Buffer.byteLength(s, "utf8");

/** Too long for the widest word, with room for its head and the personal line. */
const noWordHolds = (r: AgentRecord): boolean =>
  size(`${r.name} (#${r.seq})\n${r.body}`) > WORD_BYTES - 500;

/** A machine that is gone has no name left. */
function countByHost(records: readonly AgentRecord[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of records) {
    const host = r.hosts?.find(Boolean) ?? "gone";
    out[host] = (out[host] ?? 0) + 1;
  }
  return out;
}

/** The numbers on the path line of a card read with its breadcrumb, the root first. */
const pathOf = (card: string): string[] => {
  const first = card.split("\n", 1)[0];
  // A holon at the top has no path line: its card begins with its own head, `(#N, holon, vK)`.
  return /\(#\d+, /.test(first) ? [] : [...first.matchAll(/\(#(\d+)\)/g)].map((m) => m[1]);
};

export function createFeed(store: AgentStore, now: () => number = Date.now): Feed {
  const chains = new Map<string, { sources: Source[]; until: number }>();
  const flights = new Map<string, Promise<Source[]>>();

  /** The holon, those above it from the nearest, the graph's standards. */
  async function sourcesOf(call: MindCall, realm: string, holon: string): Promise<Source[]> {
    const key = `${realm}#${holon}`;
    const had = chains.get(key);
    if (had && now() < had.until) return had.sources;
    // The former chain answers at once and is read anew beside: holons move rarely.
    if (had) {
      had.until = now() + CHAIN_RETRY_MS;
      void readOnce(call, realm, holon, key);
      return had.sources;
    }
    return readOnce(call, realm, holon, key);
  }

  /** Sessions that start at once share one read (#11351). */
  function readOnce(call: MindCall, realm: string, holon: string, key: string): Promise<Source[]> {
    const out = flights.get(key);
    if (out) return out;
    const flight = readChain(call, realm, holon, key).finally(() => flights.delete(key));
    flights.set(key, flight);
    return flight;
  }

  async function readChain(
    call: MindCall,
    realm: string,
    holon: string,
    key: string,
  ): Promise<Source[]> {
    const had = chains.get(key);
    const quiet = () => ({ isError: true, text: "" });
    const [card, norms] = await Promise.all([
      call(tool("look"), { realm, node_id: `#${holon}`, breadcrumb: true }).catch(quiet),
      call(tool("search"), {
        realm,
        q: "",
        node_type: "holon",
        attrs_filter: "kind:standards",
        ...ACTIVE_MODES,
        limit: 10,
      }).catch(quiet),
    ]);
    const own = (kind: Source["kind"]) => (seq: string) => ({ kind, realm, holon: seq, own: true });
    // A standards holon let go gives no rules, though its principles stand active each by itself.
    const standards = norms.isError
      ? []
      : norms.text.split("\n").flatMap((l) => {
          const [, , seq, head] = MIND_ROW.exec(l) ?? [];
          return seq && !INACTIVE.test(head ?? "") ? [seq] : [];
        });
    const above = card.isError ? [] : pathOf(card.text).reverse();
    const sources: Source[] = [
      { kind: "holon", realm, holon },
      ...above.filter((seq) => !standards.includes(seq)).map(own("holon")),
      ...standards.map(own("standards")),
    ];
    const whole = !card.isError && !norms.isError;
    if (!whole && had) return had.sources;
    chains.set(key, { sources, until: now() + (whole ? CHAIN_MS : CHAIN_RETRY_MS) });
    return sources;
  }

  return {
    async word(o) {
      const holon = o.place?.holon.replace(/^#/, "");
      const sources: Source[] = [
        ...(o.place && holon ? await sourcesOf(o.call, o.place.realm, holon) : []),
        ...(o.mind ? [{ kind: "mind", realm: o.mind } as const] : []),
      ];
      const read = await Promise.all(sources.map((s) => store.read(o.call, s)));
      const unread = sources.filter((s) => store.partial(s));
      if (unread.length) o.onUnread?.(unread);
      const seen = new Set<string>();
      const keyOf = (r: AgentRecord): string => `${r.realm}#${r.seq}`;
      const every = read.flatMap((r) => r ?? []);
      const foreign = every.filter((r) => r.hosts && !r.hosts.some(isThisHost));
      // By the number, not the copy: a folder bound to the personal graph reads the record twice.
      const elsewhere = new Set(foreign.map(keyOf));
      const all = every.filter((r) => {
        const key = keyOf(r);
        return !elsewhere.has(key) && !seen.has(key) && !!seen.add(key);
      });
      const withheld = o.given.fresh(pickFor(foreign, o.stage, o.can));
      if (withheld.length) o.onForeign?.(countByHost(withheld));
      const picked = pickFor(all, o.stage, o.can);
      o.onPicked?.({ all: picked.length, ahead: aheadOf(all, o.can), sources });
      const fresh = o.given.fresh(picked).filter((r) => !o.longOnly || noWordHolds(r));
      if (!fresh.length) return null;

      const W = words(AGENT_RECORDS);
      const byName = o.stage === "start" && (o.startKriya ?? START_KRIYA) === "name";
      const lines: string[] = [];
      const laid: AgentRecord[] = [];
      const limit = o.limit ?? WORD_BYTES;
      let bytes = size(W.head(o.stage, fresh.length));
      let personal = false;
      for (const r of fresh) {
        const head = `${r.name} (#${r.seq})`;
        const own = r.realm === o.mind;
        const lead = own && !personal ? [W.personal()] : [];
        const body = byName && r.type === "kriya" ? head : `${head}\n${r.body}`.trimEnd();
        let text = [...lead, body].join("\n\n");
        // Longer than any word of this size, and never cut (#13631): the widest word names it and
        // sends to the node; a narrow one leaves it, not given yet, to a wider one.
        const long =
          size(W.head(o.stage, 1)) + size(text) + 2 > limit ||
          (limit === WORD_BYTES && noWordHolds(r));
        const later = long && !noWordHolds(r);
        if (later && !o.stops) continue;
        if (long) {
          const kb = String(Math.ceil(size(r.body) / 1000));
          text = [...lead, `${head}\n${W.tooLong(`${r.realm} #${r.seq}`, kb)}`].join("\n\n");
        }
        if (lines.length && bytes + size(text) + 2 > limit) break;
        lines.push(text);
        if (!later) laid.push(r);
        bytes += size(text) + 2;
        personal ||= own;
      }
      const left = fresh.length - laid.length;
      const tail = left ? [W.left(left)] : [];
      const text = [W.head(o.stage, lines.length), ...lines, ...tail].join("\n\n");
      return { text: lines.length ? text : "", laid, left };
    },
  };
}
