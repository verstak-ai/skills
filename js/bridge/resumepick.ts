// Which hold records a seat return (resume.ts) counts as its own (graph @nks/nks-dev, nodes #5151, #6017).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { sameDir as oneDir } from "../shared/canon.ts";
import { standingsDirOf } from "../shared/standings.ts";
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";
import { conversationKeys } from "./conversation.ts";
import { ledKey } from "./hold.ts";
import {
  eraOf,
  formerKeysIn,
  type HoldRecord,
  keyOf,
  ownRecord,
  readHoldRecord,
} from "./holdrecord.ts";

export interface ResumeSelector {
  /** Standing key — preferred: the exact record. */
  key?: string;
  /** Session directory — fallback: this harness's records stood by this session, freshest first. */
  cwd?: string;
  /** The harness session of this bridge: by directory only its own records count (#6017). */
  session?: string;
}

/**
 * Own hold records under the selector, same harness: by key first, then by
 * directory, freshest first. Key is a preference, directory a fallback, not "or": a
 * stale key (bridge killed between released and held) must not mute a live record.
 * By directory only records stood by THIS session or the seat this bridge leads
 * count (#6017); a seat released by `left` never does — only stand by name returns it.
 * `sameDir` — all same-directory records of this harness; `legacy` — records of an
 * earlier build without a session, named aloud but not taken.
 */
export function recordsFor(sel: ResumeSelector): {
  own: HoldRecord[];
  sameDir: string[];
  legacy: HoldRecord[];
  left: string[];
  neighbour: string[];
  /** Keyed records not taken, by name, with the fresher seat of the session that won. */
  stale: { name: string; fresher: string }[];
} {
  const dir = standingsDirOf(CFG.authDir);
  if (!existsSync(dir))
    return { own: [], sameDir: [], legacy: [], left: [], neighbour: [], stale: [] };
  const mine = harnessName();
  const led = ledKey();
  const talks = conversationKeys(sel.session ?? null).length > 0;
  const byKey: HoldRecord[] = [];
  const byCwd: HoldRecord[] = [];
  const sameDir: string[] = [];
  const legacy: HoldRecord[] = [];
  const left: string[] = [];
  const neighbour: string[] = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".hold"))) {
    try {
      const rec = JSON.parse(readFileSync(join(dir, f), "utf8")) as HoldRecord;
      // Another harness's record: a bridge of another harness in the same copy keeps its seat.
      if (!rec || rec.client !== mine) continue;
      const key = keyOf(rec.realm, rec.karta, rec.name);
      // A record moved to @owner/slug answers to its earlier key too (holdcanon.ts).
      const keyed = !!sel.key && (key === sel.key || formerKeysIn(rec).includes(sel.key));
      const inDir = oneDir(rec.cwd, sel.cwd); // /tmp and /private/tmp are one directory (#5048)
      // Stood by this session — taken outside the directory too: sessions move (#6550).
      const stoodBy = (!!sel.session && rec.session === sel.session) || ownRecord(rec);
      if (!keyed && !inDir && !stoodBy) continue;
      // Read by key as stand does: an expired record is erased and not read.
      const fresh = readHoldRecord(key);
      if (!fresh) continue;
      if (inDir) sameDir.push(key);
      if (fresh.left) {
        left.push(key);
        continue;
      }
      const own = (!!sel.session && fresh.session === sel.session) || ownRecord(fresh);
      const stoodHere = key === led || own;
      // By key too, a neighbour's seat is not taken: another named session stood on it (#6706).
      // So is another conversation's, whatever its session (#14878).
      const theirs =
        !own && ((!!sel.session && !!fresh.session) || (talks && !!fresh.conversation));
      if (keyed && theirs) neighbour.push(key);
      else if (keyed) byKey.push(fresh);
      else if (stoodHere) byCwd.push(fresh);
      else if (!fresh.session) legacy.push(fresh);
    } catch {
      /* foreign or broken file */
    }
  }
  // A satellite is one seat per session in a role and graph: of its records there only the latest
  // era is a candidate — the session stood on it last. An earlier era's record (a stale loss marker,
  // a gone twin server), by key or by session, is not taken, also when the latest one does not come
  // back (case №954). The era is when the session stood (stoodAt), not the record's life (at).
  const stale: { name: string; fresher: string }[] = [];
  let keyed = byKey;
  let bySession = byCwd.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  if (CFG.satellite) {
    const role = (r: HoldRecord) => `${r.realm}\0${String(r.karta)}`;
    const latest = new Map<string, HoldRecord>();
    for (const r of [...byKey, ...byCwd]) {
      const had = latest.get(role(r));
      if (!had || eraOf(r) > eraOf(had)) latest.set(role(r), r);
    }
    const kept = (r: HoldRecord) => {
      const top = latest.get(role(r)) as HoldRecord;
      if (top === r || eraOf(top) <= eraOf(r)) return true;
      stale.push({ name: r.name, fresher: top.name });
      return false;
    };
    keyed = byKey.filter(kept);
    bySession = byCwd.filter(kept).sort((a, b) => eraOf(b) - eraOf(a));
  }
  return {
    own: keyed.length ? keyed : bySession,
    sameDir,
    legacy,
    left,
    neighbour,
    stale,
  };
}
