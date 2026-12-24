// Antigravity without a window (graph @nks/nks-dev, nodes #12904, #12903 — agy 1.5.27):
// `agy --output-format stream-json … -p "<brief>"` in the run's tree, -p last with its prompt (an
// earlier -p eats the next flag as the prompt). agy takes no conversation id at its start: the
// first event, init, names it. Its MCP entry is the global one only — the bridge it raises
// inherits agy's environment, the call's pair in it. The turn ends with result, status SUCCESS
// for a clean one. Without a login it prints result ERROR and does not exit (#12907): the
// observer ends such a process past a grace (orchestra-dsh-proc.ts). The launch's mark is
// `--log-file <private path>`; the continuation is `--conversation <id>`.
import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { join } from "node:path";

import { modelFlag } from "./orchestra-defaults.ts";
import type { HeadlessKind, TurnRead } from "./orchestra-headless-types.ts";
import { DORMANT_WINDOW_MS } from "./orchestra-window.ts";

/** --mode's choices as agy 1.5.27 names them. */
const MODES = ["accept-edits", "auto", "plan"];
const DURATION = /^\d+(ms|s|m|h)$/;
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const LOG_TAIL_BYTES = 16_384;
// Observed live on agy 1.5.27 (#13218): quota 429 with an active timer logs only to `--log-file`.
// Pure ASCII pattern matched on `latin1`-decoded bytes so 1 code unit === 1 file byte across UTF-8.
const LOG_QUOTA_ERR =
  /(?:ResourceExhausted,[ \t]*HTTP[ \t]*429|RESOURCE_EXHAUSTED[ \t]*\(code[ \t]*429\))[^\r\n]*usage limit reached|Print mode:[ \t]*turn ended with error/gi;

function readLogFailure(markPath: string): { final: string; markEnd: number } | null {
  let fd: number;
  try {
    fd = openSync(markPath, "r");
  } catch {
    return null;
  }
  try {
    const size = fstatSync(fd).size;
    if (size <= 0) return null;
    const start = Math.max(0, size - LOG_TAIL_BYTES);
    const buf = Buffer.allocUnsafe(size - start);
    const got = readSync(fd, buf, 0, buf.length, start);
    const tail = buf.subarray(0, got).toString("latin1");
    LOG_QUOTA_ERR.lastIndex = 0;
    let lastEnd = -1;
    for (let m = LOG_QUOTA_ERR.exec(tail); m; m = LOG_QUOTA_ERR.exec(tail))
      lastEnd = start + m.index + m[0].length;
    return lastEnd >= 0 ? { final: "ERROR", markEnd: lastEnd } : null;
  } catch {
    return null;
  } finally {
    closeSync(fd);
  }
}

export const AGY: HeadlessKind = {
  keys: ["mode", "print_timeout"],
  extras(offer) {
    const mode = offer.mode === undefined ? null : str(offer.mode);
    const limit = offer.print_timeout === undefined ? null : str(offer.print_timeout);
    if (mode !== null && !MODES.includes(mode)) return null;
    if (limit !== null && !DURATION.test(limit)) return null;
    return { mode, print_timeout: limit };
  },
  model: (m) => m !== "" && !/\s/.test(m),
  ready: () => ({ found: {} }),
  presetSession: false,
  markFlag: "--log-file",
  mark: (value, dir) => join(dir, `${value}.log`),
  argv: ({ spec, model, brief, session, resume, mark }) => [
    ...(resume ? ["--conversation", String(session)] : []),
    "--output-format",
    "stream-json",
    ...modelFlag(model),
    // A turn no longer than the sleep's own window, unless the description names its limit.
    "--print-timeout",
    spec.print_timeout ?? `${Math.round(DORMANT_WINDOW_MS / 1000)}s`,
    "--mode",
    spec.mode ?? "auto",
    "--log-file",
    mark,
    ...((spec.mode ?? "auto") !== "plan" ? ["--dangerously-skip-permissions"] : []),
    "-p",
    brief,
  ],
  // agy may print result ERROR and stay (#12907), or log quota 429 only to `--log-file` (#13218).
  hangsAfterError: true,
  logFailure: readLogFailure,
  turn(events) {
    const out: TurnRead = {};
    for (const e of events) {
      const id = typeof e.conversation_id === "string" ? e.conversation_id.slice(0, 128) : "";
      if (e.event === "init" && id && !out.session) out.session = id;
      if (e.event === "result") {
        const status = (e.result as { status?: unknown } | undefined)?.status;
        out.final = status === "SUCCESS" ? "completed" : str(status).slice(0, 64) || "unknown";
      }
    }
    return out;
  },
};
