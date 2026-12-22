// Core stateless lifecycle hook evaluation shared by the daemon and thin standalone hook bundles
// (graph @nks/nks-dev, nodes #12882, #12883, #11719): SessionStart start/invite, PreToolUse
// native question gate, and PostToolUse/PostInvocation push/merge rituals + origin backfill.
import { LANGS } from "../delivery/lang.ts";
import { COVER } from "../delivery/patterns/cover.ts";
import { REPO_SIGNS } from "../delivery/patterns/reposigns.ts";
import { QUESTION_SCOPE } from "../delivery/questions.ts";
import { ONBOARD_START } from "../delivery/words/onboardstart.ts";
import { QUESTION_GUARD } from "../delivery/words/question-guard.ts";
import type { CoverKeys } from "./cover-stamp.ts";
import { type Lang, wordsIn } from "./lang.ts";
import {
  type HookHarness,
  readRepoSigns,
  type RepoSigns,
  type SignKeys,
} from "./reposigns-read.ts";
import { shellNotes, type ShellRite } from "./ritenotes.ts";
import { readRitualCover, type RitualCover, startWord } from "./ritualcover-read.ts";
import { pushed } from "./ritualjudge.ts";
import type { SeamHookResponse, SeamLifecycleHookRequest } from "./seam.ts";

export const QUESTION_TOOLS = new Set([
  "AskUserQuestion",
  "question",
  "ask_question",
  "ask_user_question",
]);

const isKnownLang = (v: string | undefined): v is Lang =>
  (LANGS as readonly string[]).includes(v ?? "");

export interface LifecycleCoreDeps {
  authDir?: string;
  skipRite?: (root: string, sourceOrTool: string, kind: "start" | ShellRite) => boolean;
  onPush?: (dir: string) => void;
  coverOf?: (dir: string, cover?: CoverKeys, authDir?: string) => RitualCover | null;
  signsOf?: (
    dir: string,
    harness: HookHarness,
    keys?: SignKeys,
    cover?: CoverKeys,
    authDir?: string,
  ) => RepoSigns;
}

export function evaluateLifecycleCore(
  req: SeamLifecycleHookRequest,
  deps: LifecycleCoreDeps = {},
): Partial<SeamHookResponse> | null {
  const dir = req.cwd || process.cwd();
  const harness = req.harness as HookHarness;
  const authDir = deps.authDir;
  const coverOf = deps.coverOf ?? readRitualCover;
  const signsOf = deps.signsOf ?? readRepoSigns;
  const reqLang: Lang | undefined = isKnownLang(req.lang) ? req.lang : undefined;

  if (req.event === "PreToolUse") {
    const toolName = String(req.tool_name ?? "");
    if (!QUESTION_TOOLS.has(toolName)) return null;
    const signs = signsOf(dir, harness, REPO_SIGNS, COVER, authDir);
    const blocked = QUESTION_SCOPE === "all" || signs.cover;
    if (!blocked) return { decision: "allow" };
    const cover = coverOf(dir, COVER, authDir);
    return { decision: "deny", reason: wordsIn(QUESTION_GUARD, cover?.lang ?? reqLang).guard() };
  }

  if (req.event === "SessionStart") {
    const source = req.source || "startup";
    if (source === "compact") return null;
    const cover = coverOf(dir, COVER, authDir);
    const effectiveLang = cover?.lang ?? reqLang;
    if (cover) {
      const skip = deps.skipRite?.(cover.root, source, "start") ?? false;
      const effective = effectiveLang ? { ...cover, lang: effectiveLang } : cover;
      return cover.on.has("start") && !skip ? { messages: [startWord(effective)] } : {};
    }
    return signsOf(dir, harness, REPO_SIGNS, COVER, authDir).verdict === "invite"
      ? { messages: [wordsIn(ONBOARD_START, reqLang).start()] }
      : {};
  }

  if (req.event === "PostToolUse" || req.event === "PostInvocation") {
    if (req.shell_calls?.some((c) => pushed(c, dir))) {
      deps.onPush?.(dir);
    }
    const cover = coverOf(dir, COVER, authDir);
    if (!cover || !req.shell_calls?.length) return {};
    const effectiveLang = cover.lang ?? reqLang;
    const effective = effectiveLang ? { ...cover, lang: effectiveLang } : cover;
    const messages: string[] = [];
    for (const call of req.shell_calls) {
      messages.push(
        ...shellNotes(
          effective,
          call,
          dir,
          (kind) => deps.skipRite?.(cover.root, "Bash", kind) ?? false,
        ),
      );
    }
    return messages.length ? { messages } : {};
  }

  return null;
}
