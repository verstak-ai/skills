// Read-only local inspection of a repository's alignment signs without on-disk cover migration
// (graph @nks/nks-dev, node #8089).
import { readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { COVER } from "../delivery/patterns/cover.ts";
import { REPO_SIGNS } from "../delivery/patterns/reposigns.ts";
import { type BindingFinder, findBindingUpwardOnly } from "./binding-read.ts";
import { type CoverKeys, hasCover, stampOf } from "./cover-stamp.ts";
import { coverBlock } from "./coverblock.ts";
import { isOnboardMuted } from "./folderreg.ts";

export type RepoVerdict = "invite" | "aligned" | "partial" | "outside" | "foreign";

/** The harness asking: the ones the bootstrap writes a start hook for; dsh, antigravity, pi, codex, and null need none. */
export type HookHarness =
  "claude-code" | "opencode" | "dsh" | "antigravity" | "pi" | "codex" | null;

export interface RepoSigns {
  root: string | null;
  cover: boolean;
  stamp: boolean;
  hooks: { "claude-code": boolean; opencode: boolean };
  verdict: RepoVerdict;
}

export interface SignKeys {
  readonly settings: string;
  readonly startMark: RegExp;
  readonly rituals: string;
}

const exists = (path: string): boolean => {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
};

const text = (path: string): string | null => {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
};

/** The nearest directory upward holding .git; none — null. */
export function repoRoot(dir: string): string | null {
  let at = resolve(dir);
  for (;;) {
    if (exists(join(at, ".git"))) return at;
    const up = dirname(at);
    if (up === at) return null;
    at = up;
  }
}

/** A SessionStart entry whose command carries the delivery's mark. */
function startHook(settings: string | null, mark: RegExp): boolean {
  if (settings === null) return false;
  try {
    const entries = (JSON.parse(settings) as { hooks?: { SessionStart?: unknown } })?.hooks
      ?.SessionStart;
    if (!Array.isArray(entries)) return false;
    return entries.some(
      (e) =>
        Array.isArray((e as { hooks?: unknown })?.hooks) &&
        (e as { hooks: unknown[] }).hooks.some((h) => {
          const command = (h as { command?: unknown })?.command;
          return typeof command === "string" && mark.test(command);
        }),
    );
  } catch {
    return false;
  }
}

/** Read-only signs of the folder or repository holding dir, using the supplied binding finder. */
export function readRepoSigns(
  dir: string,
  harness: HookHarness,
  keys: SignKeys = REPO_SIGNS,
  cover: CoverKeys = COVER,
  authDir?: string,
  findBinding: BindingFinder<CoverKeys> = findBindingUpwardOnly,
): RepoSigns {
  const root = repoRoot(dir);
  const hooks = { "claude-code": false, opencode: false };
  const bound = cover.bindingFile ? findBinding(dir, cover, authDir, root) : null;
  if (bound) {
    const base = root ?? bound.dir;
    const hooked = {
      "claude-code": startHook(text(join(base, keys.settings)), keys.startMark),
      opencode: exists(join(base, keys.rituals)),
    };
    const hasGraph = !!bound.data.graph;
    const full = hasGraph && !!bound.data.holon && !!bound.data.agent_role;
    return {
      root: base,
      cover: hasGraph,
      stamp: full,
      hooks: hooked,
      verdict: full ? "aligned" : hasGraph ? "partial" : root ? "invite" : "outside",
    };
  }
  if (root === null) return { root, cover: false, stamp: false, hooks, verdict: "outside" };
  const agents = text(join(root, cover.file));
  const stamped = agents === null ? null : stampOf(agents, cover);
  const signs = {
    cover: agents !== null && stamped !== "foreign" && hasCover(agents, cover),
    stamp: stamped === "own",
    hooks: {
      "claude-code": startHook(text(join(root, keys.settings)), keys.startMark),
      opencode: exists(join(root, keys.rituals)),
    },
  };
  const hooked = signs.hooks["claude-code"] || signs.hooks.opencode;
  const any = signs.cover || signs.stamp || hooked;
  const block = agents === null ? null : coverBlock(agents, cover.root);
  const carried = !!block?.get("graph") && !!block.get("holon") && !!block.get("agent_role");
  const complete =
    signs.cover &&
    signs.stamp &&
    (harness === null ||
      harness === "dsh" ||
      harness === "antigravity" ||
      harness === "pi" ||
      harness === "codex" ||
      carried ||
      signs.hooks[harness]);
  const verdict =
    stamped === "foreign" && !hooked
      ? "foreign"
      : !any
        ? cover.bindingFile && isOnboardMuted(dir, authDir)
          ? "outside"
          : "invite"
        : complete
          ? "aligned"
          : "partial";
  return { root, ...signs, verdict };
}
