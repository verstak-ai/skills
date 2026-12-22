// The start word of a dsh session (graph @nks/nks-dev, node #10921): on the session's first
// agent/created the cover of the session's repository (shared/ritualcover.ts, the same reading
// as OpenCode's rites) names the graph and the role, and the word goes into the agent's system
// prompt — an agent-local section of payload.agent.ctx.systemPrompt, observed live on
// 0.2.2-rc.1 to reach the system message of every model request of that agent and to go with
// it. A resumed session hears why: its seat went with the last process. No cover, another
// delivery's cover, the start ritual switched off — silence; an unsupported cover contract is
// warned of all the same, and a repository with no sign of alignment (shared/reposigns.ts)
// hears the onboarding invitation (#11071).
/* eslint-disable @typescript-eslint/no-explicit-any -- dsh SDK objects without a schema */
import {
  COVER,
  COVER_MIGRATE,
  DSH,
  ONBOARD_START,
  ORACLE_WORDS,
  REPO_SIGNS,
} from "../delivery/index.ts";
import { repoAgentsBudgetWarning, repoContractWarning } from "../shared/covercontract.ts";
import { consumeCoverMigrationNotice } from "../shared/folderreg.ts";
import { wordsIn } from "../shared/lang.ts";
import {
  isMediatorCaps,
  narrowBriefMode,
  parseCapSet,
  resolveEffectiveCaps,
} from "../shared/mediator-lifecycle.ts";
import { repoSigns } from "../shared/reposigns.ts";
import { ritualCover, startWord } from "../shared/ritualcover.ts";
import type { HeldSeat } from "../shared/sameseat.ts";

/** The section's name in the agent's prompt registry. */
export const START_SECTION = "delivery:start";
/** After the persona's suffix (10200): the word closes the system prompt. */
const ORDER = 10300;

/** The word for a session started (startup) or continued (resume) in dir; else null. An
 * unsupported cover contract is warned of first, the start ritual on or off — as OpenCode's
 * and Claude Code's start (shared/covercontract.ts). */
export function startText(
  dir: string,
  source: unknown,
  seat?: HeldSeat | null,
  authDir?: string,
): string | null {
  if (source !== "startup" && source !== "resume") return null;
  const cover = ritualCover(dir, COVER, authDir);
  const warning = repoContractWarning(dir, cover?.lang);
  const budgetWarn = cover ? repoAgentsBudgetWarning(dir, cover.lang, cover.root) : null;
  const devCaps = cover ? resolveEffectiveCaps(undefined, dir, authDir) : undefined;
  const capSet = parseCapSet(devCaps);
  const narrow = narrowBriefMode(devCaps);
  const W = wordsIn(DSH, cover?.lang);
  // The plugin's seating took the seat before the first prompt (#11076): name it, no stand.
  const tail = seat
    ? W.startSeated(seat.name, seat.karta, seat.realm, source === "resume", narrow)
    : source === "resume"
      ? W.startResumed(narrow)
      : W.startListen(narrow);
  const head = cover
    ? isMediatorCaps(devCaps)
      ? wordsIn(ORACLE_WORDS, cover.lang).oracleStart({
          graph: cover.graph,
          holon: cover.holon,
          role: cover.role,
          hasSecretary: capSet.has("secretary") || capSet.has("collab"),
          hasGraph: capSet.has("graph"),
          hasOracle: capSet.has("oracle"),
        })
      : startWord(cover)
    : null;
  const start = cover?.on.has("start") && head ? [head, tail].join("\n\n") : null;
  const mig =
    seat &&
    COVER.bindingFile &&
    cover?.role &&
    seat.karta.replace(/^#/, "") === cover.role.replace(/^#/, "")
      ? consumeCoverMigrationNotice(dir, authDir)
      : null;
  const migWord =
    mig && COVER.bindingFile
      ? wordsIn(COVER_MIGRATE, cover?.lang).notice(
          COVER.bindingFile,
          COVER.file,
          mig.dropped.join(", "),
        )
      : null;
  // A repository never aligned for the agent: the invitation, after the seat's word (#11071).
  const invite =
    repoSigns(dir, "dsh", REPO_SIGNS, COVER, authDir).verdict === "invite"
      ? wordsIn(ONBOARD_START, cover?.lang).start()
      : null;
  return [warning, budgetWarn, start, migWord, invite].filter(Boolean).join("\n\n") || null;
}

/**
 * Put the start word into the agent's system prompt; true when a section was registered.
 * A missing registry or a failed registration is said on log and is not retried.
 */
export function putStartWord(
  agent: any,
  source: unknown,
  dir: string,
  log: (why: string) => void,
  authDir?: string,
): boolean {
  const text = startText(dir, source, null, authDir);
  const prompt = agent?.ctx?.systemPrompt;
  if (!text) return false;
  if (typeof prompt?.section !== "function") {
    log("agent.ctx.systemPrompt.section is absent"); // the surface moved: say it, not guess
    return false;
  }
  try {
    prompt.section({ name: START_SECTION, order: ORDER, text, interpolate: false });
    return true;
  } catch (e) {
    log((e as Error).message);
    return false;
  }
}

/**
 * The assembled prompt with the start section saying the seat the seating took: the
 * presentation waterfall system-prompt/assemble ({sections: [{name, text}], …} — types of the
 * installed @deepseek-ai/dsh-system-prompt 0.2.2-rc.1, index.d.ts:27, 85-118; the section's text
 * is fixed before it, lib/index.js:386-401) runs for each model step before the request; no
 * seat, no section — unchanged.
 */
export function seatedStart(
  out: any,
  dir: string,
  source: unknown,
  seat: HeldSeat | null,
  authDir?: string,
): unknown {
  if (!seat || !Array.isArray(out?.sections)) return out;
  const text = startText(dir, source, seat, authDir);
  if (!text) return out;
  const sections = out.sections.map((s: any) => (s?.name === START_SECTION ? { ...s, text } : s));
  return { ...out, sections };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
