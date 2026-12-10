// Incremental file reader and atomic cursor store for Antigravity transcripts (#11537).
// Keeps hook I/O O(delta) across long conversations by reading only bytes past state.offset.
import { createHash } from "node:crypto";
import {
  closeSync,
  fstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import {
  type AgyTranscriptState,
  applyTranscriptEntry,
  type CompletedShellCall,
  emptyTranscriptState,
} from "./agy-transcript.ts";
import { seamRunDir } from "./seam-path.ts";

export function agyCursorDir(authDir: string): string {
  return join(seamRunDir(authDir), "agy-cursors");
}

export function agyCursorPath(authDir: string, conversationId: string): string {
  const hash = createHash("sha256").update(conversationId).digest("hex").slice(0, 16);
  return join(agyCursorDir(authDir), `${hash}.json`);
}

export function readAgyCursor(file: string): AgyTranscriptState | null {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as AgyTranscriptState;
  } catch {
    return null;
  }
}

export function writeAgyCursor(file: string, dir: string, state: AgyTranscriptState): void {
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tmp = `${file}.tmp-${process.pid}`;
    writeFileSync(tmp, JSON.stringify(state), { mode: 0o600 });
    renameSync(tmp, file);
  } catch {}
}

/** Advance transcript state incrementally from `path`; tolerates missing or truncated files. */
export function advanceTranscript(
  path: string,
  prev: AgyTranscriptState | null,
  completedCmds?: CompletedShellCall[],
): AgyTranscriptState {
  let state = prev ? structuredClone(prev) : emptyTranscriptState();
  if (completedCmds && state.queued_cmds?.length) {
    completedCmds.push(...state.queued_cmds);
    state.queued_cmds = [];
  }
  let fd: number;
  try {
    fd = openSync(path, "r");
  } catch {
    return state;
  }
  try {
    const size = fstatSync(fd).size;
    if (size < state.offset) state = emptyTranscriptState();
    if (size <= state.offset) return state;
    const len = size - state.offset;
    const buf = Buffer.allocUnsafe(len);
    let got = 0;
    while (got < len) {
      const n = readSync(fd, buf, got, len - got, state.offset + got);
      if (n <= 0) break;
      got += n;
    }
    const slice = buf.subarray(0, got);
    const lastNl = slice.lastIndexOf(0x0a);
    if (lastNl < 0) return state;
    const text = slice.subarray(0, lastNl).toString("utf8");
    state.offset += lastNl + 1;
    for (const raw of text.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      try {
        const parsed = JSON.parse(line) as Record<string, unknown>;
        if (parsed && typeof parsed === "object")
          applyTranscriptEntry(state, parsed, completedCmds);
      } catch {}
    }
    return state;
  } finally {
    try {
      closeSync(fd);
    } catch {}
  }
}
