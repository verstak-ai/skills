// The words of a dsh session's hearing (the core's dsh/hearing.ts): the lines the ear says in the
// dsh console — the seat's signal, deafness with no seat, what did not reach the session — and the
// tails of the start word (dsh/start.ts, graph @nks/nks-dev, node #10921); the start word itself is
// shared with OpenCode (PREPARE.start). The plugin's message form and the role's way back after a
// compaction are shared too (COMPACTION).
import type { Lang } from "../lang.ts";
import { PRODUCT } from "../product.ts";
import { tool } from "../protocol.ts";
import type { NarrowBriefMode } from "./orchestra.ts";

export interface DshWords {
  /** The ear stood: listening on the seat by its key. */
  listening: (key: string) => string;
  /** The attach window (s) passed, and this session's seat has not stood. */
  deafNoStanding: (seconds: number) => string;
  /** keys — comma-separated: several seats are named this session's, the ear does not guess. */
  deafSeveral: (keys: string) => string;
  /** The bridge left or did not raise the socket within the attach window. */
  gone: (why: string) => string;
  /** The seat was taken off: a dead token, evicted or stopped by its owner. */
  seatGone: (why: string) => string;
  /** A frame or a word did not reach the live session. */
  notDelivered: (why: string) => string;
  /** The new session's start tail (dsh/start.ts): the plugin hears the seat; the skill is loaded
   * by the skill tool — its Start, or in narrowMode only the slim oracle/work/collab methods; the
   * task is a share in the case to its line's outcome. */
  startListen: (narrowMode?: NarrowBriefMode) => string;
  /** The continued session's start tail: the seat went with the last process; a word left to the
   * seat comes within this turn — answer it first. */
  startResumed: (narrowMode?: NarrowBriefMode) => string;
  /** The start tail when the plugin seated the session before its first request (#11076). */
  startSeated: (
    place: string,
    karta: string,
    realm: string,
    resumed: boolean,
    narrowMode?: NarrowBriefMode,
  ) => string;
}

const TASK =
  " This session's task is your share in the case until its line's outcome, not entering the case: once in, do the work and close the line with its outcome.";

const enLoadSkills = (narrowMode?: NarrowBriefMode): string =>
  narrowMode === "oracle_collab"
    ? `Narrow mode: load the ${PRODUCT} skill with the skill tool and follow only the methods oracle, work, and collab (\`methods/oracle.md\`, \`methods/work.md\`, \`methods/collab.md\`).`
    : narrowMode === "oracle_case"
      ? `Narrow mode: load the ${PRODUCT} skill with the skill tool and follow only the methods oracle and work (\`methods/oracle.md\`, \`methods/work.md\`).`
      : narrowMode === "graph_collab"
        ? `Load the ${PRODUCT} skill with the skill tool and follow its Start and the method collab (\`methods/collab.md\`).`
        : `Load the ${PRODUCT} skill with the skill tool and follow its Start.`;

const enAfterWord = (narrowMode?: NarrowBriefMode): string =>
  narrowMode === "oracle_collab" || narrowMode === "oracle_case"
    ? "answer it first, narrow-mode setup after."
    : "answer it first, the Start after.";

export const DSH: Readonly<Record<Lang, DshWords>> = {
  en: {
    listening: (key) => `listening on seat ${key}`,
    deafNoStanding: (seconds) =>
      `no hearing yet: this session's seat has not stood in ${seconds}s — still waiting; until it stands, case frames don't arrive`,
    deafSeveral: (keys) =>
      `no hearing: several seats are named this session's (${keys}) — not guessing, tell the human`,
    gone: (why) => `the seat is gone: ${why}`,
    seatGone: (why) => `the seat was taken off: ${why}`,
    notDelivered: (why) => `did not reach the session: ${why}`,
    startListen: (narrowMode) =>
      `The delivery's plugin hears this session's seat: take it (${tool("stand")}), and case frames arrive as turns. ${enLoadSkills(narrowMode)}${TASK}`,
    startResumed: (narrowMode) =>
      `The session is continued by a new process: its seat went with the last one — take it again (${tool("stand")}). What was said to the seat after the exit, if anything, comes within this turn once you take it — ${enAfterWord(narrowMode)} ${enLoadSkills(narrowMode)}${TASK}`,
    startSeated: (place, karta, realm, resumed, narrowMode) =>
      `This session's seat already stands: ${place}, role #${karta} in ${realm} — the delivery's plugin seated it, no need to take it again (${tool("stand")}); case frames arrive as turns.${resumed ? ` What was said to the seat after the exit, if anything, comes within this turn — beside the task or as a next step; ${enAfterWord(narrowMode)}` : ""} ${enLoadSkills(narrowMode)}${TASK}`,
  },
};
