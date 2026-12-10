// A root not seated for a defect of its cover (rootseat.ts) waits for the alignment in the same
// session: after every tool call of the instance its cover file is looked at by a cheap stat
// (mtime, size, inode — no watcher), on every prompt of the root it is read again. Unambiguous —
// the root seats once by the same path; another defect — its exact word. A defect is a missing
// file, broken front matter, a missing or ambiguous graph or role; the contract's number is not
// the plugin's to know — the cover file itself and the start hook keep it. Alignment is only
// at a repository's root (shared/reposigns.ts), where no cover file is its entry too: the cover
// is read only in the session's own directory, and a subdirectory's never comes from the alignment.
// Elsewhere — outside a repository or below its root — main's reading: no file — silence, a
// defective one — the plain "not seated", neither waits. A stopped session waits no more:
// alignment does not lift a stop.
import { statSync } from "node:fs";
import { join } from "node:path";

import { COVER } from "../delivery/index.ts";
import { coverIn } from "../shared/coverin.ts";
import { authDirFromEnv } from "../shared/standings.ts";

export { coverIn, type Found } from "../shared/coverin.ts";

/** The cover files' signature; no file — "". */
export function stamp(where: string): string {
  const statPath = (fullPath: string): string => {
    try {
      const st = statSync(fullPath);
      return `${st.mtimeMs}:${st.size}:${st.ino}`;
    } catch {
      return "";
    }
  };
  return [
    statPath(join(where, COVER.bindingFile)),
    statPath(join(where, COVER.file)),
    statPath(join(authDirFromEnv(), "folders.json")),
  ].join("|");
}

/** What a waiting root does now: say the new reason, seat in the directory it waited in, or nothing. */
export type Again = { why: string } | { seat: string } | null;

export function createRealign(halted: (session: string) => boolean) {
  const waiting = new Map<string, { where: string; why: string; sig: string }>();
  const left = new Map<string, { where: string; why: string }>(); // moved away while waiting
  return {
    /** sig — the stamp taken before the defective read: a write in between is not missed. */
    arm(session: string, where: string, why: string, sig: string): void {
      waiting.set(session, { where, why, sig });
    },
    has: (session: string): boolean => waiting.has(session),
    drop(session: string): void {
      waiting.delete(session);
      left.delete(session);
    },
    clear(): void {
      waiting.clear();
      left.clear();
    },
    /** Moved away: the wait is kept aside, not looked at, until the session comes back; none — false. */
    leave(session: string): boolean {
      const w = waiting.get(session);
      waiting.delete(session);
      if (w) left.set(session, { where: w.where, why: w.why });
      return !!w;
    },
    /** Back in the folder it waited in: it waits again, the cover read at the next look. */
    back(session: string, where: string): boolean {
      const w = left.get(session);
      left.delete(session);
      if (!w || w.where !== where) return false;
      waiting.set(session, { ...w, sig: "\0back" });
      return true;
    },
    /** always — a prompt reads the cover even when its stamp did not move. */
    check(session: string, always: boolean): Again {
      const w = waiting.get(session);
      if (!w) return null;
      if (halted(session)) {
        waiting.delete(session);
        return null;
      }
      const sig = stamp(w.where);
      if (!always && sig === w.sig) return null;
      w.sig = sig;
      const cover = coverIn(w.where);
      if (cover === null) return null;
      if ("why" in cover) {
        if (cover.why === w.why) return null;
        w.why = cover.why;
        return { why: cover.why };
      }
      waiting.delete(session);
      return { seat: w.where };
    },
  };
}
