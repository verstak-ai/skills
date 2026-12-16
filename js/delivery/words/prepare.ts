// The prepare subcommand: the repository made ready by the bridge without a model (graph
// @nks/nks-dev, nodes #9319, #12949; the binding's form — #12877). The refusals, the REALITY.md
// stub, the start word (the delivery's start ritual, #9341) and the memory guard's message (their
// samples: skills/verstak/references/establish-mcp-hooks.md), and what is left to the model.
import type { Lang } from "../lang.ts";
import { type PrepareAddr, RITUAL_START } from "./ritualstart.ts";

export type { PrepareAddr };

/** What is left to the model, by the answer item's key. */
export type PrepareLeft =
  | "cover.graph"
  | "cover.holon"
  | "cover.agent_role"
  | "cover.contract"
  | "cover.flat"
  | "cover.repeat"
  | "cover.rituals"
  | "CLAUDE.md"
  | "hook.start"
  | "hook.guard"
  | "hook.push"
  | "hook.merge"
  | "opencode.rituals";

export interface PrepareWords {
  usage: () => string;
  badArg: (flag: string, value: string) => string;
  notRepo: (dir: string) => string;
  foreign: (file: string) => string;
  unparsed: (file: string) => string;
  /** The whole REALITY.md stub; caseNo — the alignment case's number, when named. */
  reality: (caseNo?: string) => string;
  /** The start hook's text; the core puts it in echo '…', escaping apostrophes. */
  start: (a: PrepareAddr) => string;
  /** The memory guard's message; graph — the cover's rN (no full address without the network). */
  /** section — the repository's own persistence heading as it stands; null — none found, none cited. */
  /** layout — the repository's layout label (the gotchas' home); our text routes no gotchas. */
  guard: (graph: string, section?: string | null, layout?: string | null) => string;
  /** keys — the cover's keys named twice (cover.repeat) or its unknown rituals (cover.rituals). */
  left: (item: PrepareLeft, keys?: string) => string;
  /** A script-form hook prepare could not tell as this kind: none of its own is put beside it. */
  unread: (item: PrepareLeft, hook: string) => string;
  /** The heavy AGENTS.md report (graph @nks/nks-dev, node #13258): its bytes, the raw tool names
   * inlined, and the narrow-profile reduction guide to review — the file itself is unchanged. */
  heavyAgents: (bytes: number, names: string[], stamp: boolean) => string;
  /** The label of a text answer's line: done, already there, left to the model. */
  head: (kind: "done" | "kept" | "left") => string;
}

// A ritual the repository holds as its own while the delivery carries it (graph @nks/nks-dev,
// nodes #9341, #9319, #12949); branches of other kinds in the same script stay.
const RITE = (what: string): string =>
  `the repository's own ${what} in .claude/settings.json — the delivery carries the rituals and keeps silent beside its own: take it off, and in a script with branches of other kinds only this one's branch (the verstak skill, references/establish-mcp-hooks.md)`;

export const PREPARE: Readonly<Record<Lang, PrepareWords>> = {
  en: {
    usage: () =>
      "usage: prepare [--dir <folder>] [--graph <@handle/slug|rN>] [--holon N] [--agent-role N] [--mode repo|stealth|registry] [--ensure] [--roles] [--name <name>] [--mute-onboard|--unmute-onboard] [--global] [--json]\n",
    badArg: (flag, value) => `${flag}: "${value}" is not the right form; see prepare --help`,
    notRepo: (dir) => `${dir} is not an existing directory: nothing to prepare, nothing written`,
    foreign: (file) =>
      `${file} carries another delivery's cover: switching deliveries is the person's call, nothing written`,
    unparsed: (file) => `${file} does not parse: nothing written`,
    reality: (caseNo) =>
      `# Reality — what a claim is checked against\n\nCarriers not yet established${caseNo ? `; alignment case #${caseNo}` : ""}. Until they are, behavioural claims are not accepted.\n`,
    start: (a) => RITUAL_START.en.start(a),
    guard: (g, sec, l) => RITUAL_START.en.guard(g, sec, l),
    left: (item, keys) =>
      ({
        "cover.repeat": `the key ${keys} stands twice in the front matter of AGENTS.md; strict YAML refuses it and AGENTS.md is untouched: keep one value and run prepare again`,
        "cover.rituals": `the delivery knows no ritual ${keys} in the cover's rituals: field, so it switches nothing on; its rituals: start push merge guard turn. Fix the name or drop it`,
        "cover.graph":
          'no graph named: --graph rN (verstak_realm(action="list"); the verstak skill, onboarding)',
        "cover.holon":
          "no holon named: --holon N, the repository's holon found by its repository attr or created (prepare --ensure; the verstak skill, onboarding)",
        "cover.agent_role":
          "no agent role named: --agent-role N, the holon's steward (verstak_search with steward_of) or created (prepare --ensure; the verstak skill, onboarding)",
        "cover.contract": "no contract named: the binding carries none; nothing to do",
        "cover.flat":
          "an older flat cover stands beside the block: move its addresses into .verstak.yaml by --graph, --holon and --agent-role and drop the flat keys",
        "CLAUDE.md":
          "CLAUDE.md is a file of its own, not a pointer: merge its content into AGENTS.md and replace it with the pointer (the verstak skill, references/door-repo-setup.md)",
        "hook.start": RITE("start hook"),
        "hook.guard":
          "the memory guard waits for a graph in the cover: run prepare again with --graph",
        "hook.push": RITE("push hook"),
        "hook.merge": RITE("merge hook"),
        "opencode.rituals":
          'the repository\'s own rituals plugin in .opencode/plugins — the delivery carries the rituals and keeps silent beside it: take it off, and if it carries branches of other kinds (a merge gate and the like) take off only start, push, merge and the memory guard and keep the rest in a file whose name lacks "ritual" (the verstak skill, references/establish-mcp-harness-surfaces.md)',
      })[item],
    unread: (item, hook) =>
      item === "hook.guard"
        ? `"${hook}" stands, and prepare could not tell whether it is the memory guard — none of its own was put beside it: read the script; if it is, do nothing; if not, check it against the verstak skill's references/establish-mcp-hooks.md`
        : `"${hook}" stands, and prepare could not tell whether it is the start hook: read the script; if it is, take it off once the delivery's replacement is verified (the delivery carries the start and keeps silent beside its own); if not, do nothing`,
    heavyAgents: (bytes, names, stamp) =>
      `${bytes} bytes; ${names.length} raw tool names; inlines ${[...names, ...(stamp ? ["old contract stamp"] : [])].join(", ")}. Review the narrow-profile reduction guide (the verstak skill, references/door-repo-setup.md); file unchanged`,
    head: (kind) => ({ done: "done", kept: "already there", left: "for the model" })[kind],
  },
};
