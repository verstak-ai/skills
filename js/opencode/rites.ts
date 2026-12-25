// The delivery's session rituals in OpenCode (graph @nks/nks-dev, node #9319, section RITUALS):
// what a repository's rituals plugin did, carried by the plugin and switched on by the cover of
// the session's repository (shared/ritualcover.ts). A root's first prompt gets the start word,
// the early one while the cover names only the graph (#8018); a write into local project memory is refused (shared/memorypath.ts); a shell call that pushed
// or merged gets one more line (shared/ritualjudge.ts; a push to the trunk — the merge's, #8362); a kind the cover's rituals field leaves
// out keeps silent. A repository keeping a rituals plugin
// of its own hears only that one — the delivery keeps silent there until the transition.
import { ORACLE_WORDS, PREPARE } from "../delivery/index.ts";
import { backfillLocalOrigin } from "../shared/binding.ts";
import { repoAgentsBudgetWarning, repoContractWarning } from "../shared/covercontract.ts";
import { wordsIn } from "../shared/lang.ts";
import {
  isCollabOnlyCaps,
  isMediatorCaps,
  isNarrowMediatorCaps,
  parseCapSet,
  resolveEffectiveCaps,
  touchesHiddenSkill,
} from "../shared/mediator-lifecycle.ts";
import { spawnDetachedMemorySync } from "../shared/memory-hook-spawn.ts";
import { inLocalMemory } from "../shared/memorypath.ts";
import { repoRoot } from "../shared/reposigns.ts";
import { shellNotes } from "../shared/ritenotes.ts";
import { ownRitualsPlugin, ritualCover, startWord } from "../shared/ritualcover.ts";
import { pushed } from "../shared/ritualjudge.ts";
import { latchSessionCapabilities, resolveSessionCapabilities } from "../shared/session-caps.ts";
import { TURN_RITE } from "../shared/turnend.ts";
import { sessionDirectory } from "./host.ts";
import type { Context } from "./plugin.ts";
import type { RulesDoor } from "./rulesbridge.ts";
import { setupStages } from "./stages.ts";

type Part = { type?: string; text?: string };
type Result = { content?: string | Part[]; metadata?: { exit?: unknown } };
/** The session's root by the parent chain (sessionroots.ts): the fence is the root session's own. */
type RootOf = (session: string) => Promise<string>;

// A folder gets an instance of the plugin per spelling (/tmp and /private/tmp): one line per
// call across the instances of the process, keyed by the call's id; a call without one — each.
const SAID_KEY = "__deliveryRitesSaid";
const said = ((globalThis as Record<string, unknown>)[SAID_KEY] ??=
  new Set<string>()) as Set<string>;
const once = (key: unknown): boolean =>
  typeof key !== "string" || (!said.has(key) && !!said.add(key));

/** The paths a writing call names: write and edit — path (filePath before); patch — its headers. */
function pathsOf(tool: string, input: unknown): string[] {
  const i = (input ?? {}) as { path?: unknown; filePath?: unknown; patchText?: unknown };
  if (tool === "patch" || tool === "apply_patch")
    return [
      ...String(i.patchText ?? "").matchAll(
        /^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm,
      ),
    ].map((m) => (m[1] ?? "").trim());
  return tool === "write" || tool === "edit" ? [String(i.path ?? i.filePath ?? "")] : [];
}

export function createRites(
  ctx: Context,
  resolveAuthDir?: () => string,
  rootOf: RootOf = (s) => Promise.resolve(s),
  door: RulesDoor = async () => null,
) {
  const loc = (ctx as { location?: { directory?: unknown } }).location;
  const own = typeof loc?.directory === "string" && loc.directory ? loc.directory : null;
  /** The session's directory and its cover where the delivery speaks; else null. */
  const coverOf = async (session: string) => {
    const dir = (await sessionDirectory(ctx, session)) ?? own;
    const cover = dir ? ritualCover(dir) : null;
    return dir && cover && !ownRitualsPlugin(cover.root) ? { dir, cover } : null;
  };
  const started = new Set<string>();
  return {
    forget: (session: string): void => void started.delete(session),
    capsOf: (session: string): string | undefined =>
      resolveSessionCapabilities(
        session,
        () => (own ? resolveEffectiveCaps(undefined, own, resolveAuthDir?.()) : undefined),
        resolveAuthDir?.(),
      ),
    collabOnly: (session: string): boolean =>
      isCollabOnlyCaps(
        resolveSessionCapabilities(
          session,
          // The folder's own profile, not "unknown": a miss latched as "raw" would hide a
          // narrow mediator profile from every later reader (#13267) — the fence and the
          // call guard would go quiet.
          () => (own ? resolveEffectiveCaps(undefined, own, resolveAuthDir?.()) : undefined),
          resolveAuthDir?.(),
        ),
      ),
    /** The turn's end (turnend.ts): no cover — on, a frame proves the seat; else by its rituals field. */
    async turnOn(session: string): Promise<boolean> {
      const dir = (await sessionDirectory(ctx, session)) ?? own;
      const cover = dir ? ritualCover(dir) : null;
      return !cover || cover.on.has(TURN_RITE);
    },
    /** The start word for a root's first prompt, once per session. */
    async word(session: string): Promise<string | null> {
      if (started.has(session)) return null;
      started.add(session);
      const dir = (await sessionDirectory(ctx, session)) ?? own;
      const warning = dir ? repoContractWarning(dir, ritualCover(dir)?.lang) : null;
      const c = await coverOf(session);
      const budgetWarn = c ? repoAgentsBudgetWarning(c.dir, c.cover.lang, c.cover.root) : null;
      const devCaps = c
        ? (resolveEffectiveCaps(undefined, c.dir, resolveAuthDir?.()) ??
          "graph,case,settings,oracle,collab")
        : undefined;
      if (session.trim()) latchSessionCapabilities(session, devCaps ?? "raw", resolveAuthDir?.());
      const capSet = parseCapSet(devCaps);
      const start = c?.cover.on.has("start")
        ? c.cover.holon && c.cover.role && isMediatorCaps(devCaps)
          ? wordsIn(ORACLE_WORDS, c.cover.lang).oracleStart({
              graph: c.cover.graph,
              holon: c.cover.holon,
              role: c.cover.role,
              hasSecretary: capSet.has("secretary") || capSet.has("collab"),
              hasGraph: capSet.has("graph"),
              hasOracle: capSet.has("oracle"),
            })
          : startWord(c.cover)
        : null;
      return [warning, budgetWarn, start].filter(Boolean).join("\n\n") || null;
    },
    /** Fire background safety memory hook (#12994) when narrow-mediator mode is active. */
    async memorySync(
      session: string,
      trigger: "user_word" | "session_end",
      userPrompt: string,
      previousAssistantReply: string,
    ): Promise<void> {
      const dir = (await sessionDirectory(ctx, session)) ?? own;
      const ad = resolveAuthDir?.();
      if (
        !dir ||
        !isNarrowMediatorCaps(
          resolveSessionCapabilities(session, () => resolveEffectiveCaps(undefined, dir, ad), ad),
        )
      )
        return;
      spawnDetachedMemorySync({
        cwd: dir,
        ...(ad ? { authDir: ad } : {}),
        sessionId: session,
        trigger,
        userPrompt,
        previousAssistantReply,
      });
    },
    /** The guard before a writing call and the push and merge lines after a shell call. */
    async wire(): Promise<boolean> {
      const tool = (ctx as Partial<Pick<Context, "tool">>).tool;
      if (typeof tool?.hook !== "function") return false;
      // The rules of a stage before its first call (stages.ts, #14597).
      await setupStages(ctx, {
        door,
        directoryOf: async (s) => (await sessionDirectory(ctx, s)) ?? own,
      });
      await tool.hook("execute.before", async (t) => {
        const sid = String(t.sessionID);
        const c = await coverOf(sid);
        if (c) {
          const devCaps = resolveSessionCapabilities(
            sid,
            () => resolveEffectiveCaps(undefined, c.dir, resolveAuthDir?.()),
            resolveAuthDir?.(),
          );
          // The fence is the root session's (#13267): a child session is not the narrow main
          // session, its door and ontology reads are not refused.
          if (
            isNarrowMediatorCaps(devCaps) &&
            (await rootOf(sid)) === sid &&
            touchesHiddenSkill(
              t.tool,
              t.input as Record<string, unknown> | undefined,
              parseCapSet(devCaps).has("case"),
              c.dir,
            )
          ) {
            throw new Error(wordsIn(ORACLE_WORDS, c.cover.lang).guardHiddenSkill());
          }
        }
        const paths = pathsOf(t.tool, t.input);
        if (!paths.some(Boolean)) return;
        if (c?.cover.on.has("guard") && paths.some((p) => p && inLocalMemory(p, c.dir)))
          throw new Error(
            wordsIn(PREPARE, c.cover.lang).guard(c.cover.graph, c.cover.sections.persist ?? null),
          );
      });
      await tool.hook("execute.after", async (t) => {
        if (!["shell", "bash"].includes(t.tool) || t.status !== "completed") return;
        const result = t.result as unknown as Result;
        const content = result.content;
        const output =
          typeof content === "string"
            ? content
            : (content ?? []).map((p) => p.text ?? "").join("\n");
        const exit = typeof result.metadata?.exit === "number" ? result.metadata.exit : null;
        const call = {
          command: String((t.input as { command?: unknown })?.command ?? ""),
          output,
          exit,
        };
        const c = await coverOf(String(t.sessionID));
        if (!c) return;
        if (pushed(call, c.dir)) {
          const top = repoRoot(c.dir);
          if (top) backfillLocalOrigin(top);
        }
        const note = shellNotes(c.cover, call, c.dir).join("\n\n");
        if (!note || !once(t.id)) return;
        const next: Result = {
          ...result,
          content:
            typeof content === "string"
              ? `${content}\n\n${note}`
              : [...(content ?? []), { type: "text", text: note }],
        };
        t.result = next as unknown as typeof t.result;
      });
      return true;
    },
  };
}
