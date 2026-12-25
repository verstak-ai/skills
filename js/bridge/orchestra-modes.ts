// In what permission mode an agent is born (graph @nks/nks-dev, node #14845): the machine's
// permission decides (orchestra-auto.ts), a launcher's description only narrows. One table of
// adapter and harness: the careful mode, the mode in which no action waits for a person, and the
// modes no wider than careful, which a description may name without the permission. Where a
// harness has a mode that guards itself and never asks, that is the unasked one, else the full.
// Observed: Claude Code's `auto` asks a person after repeated blocks in a thread of bb, and in a
// `-p` run goes on without asking (code.claude.com/docs/en/permission-modes, 2.1.355).
import type { BbSpec } from "./orchestra-bb.ts";
import { LAUNCHER_DEFAULTS } from "./orchestra-defaults.ts";
import type { DshSpec } from "./orchestra-dsh.ts";
import { harnessRefusal } from "./orchestra-harnesses.ts";
import type { HeadlessSpec } from "./orchestra-headless-types.ts";
import type { Launcher } from "./orchestra-launcher-types.ts";

/** The refusal of a harness that has no careful mode here: it names the person's command. */
export const NEEDS_AUTO = "needs_orchestra_auto_on";
/** The permission was taken back while the launch was prepared. */
export const AUTO_WITHDRAWN = "auto_withdrawn";

interface Modes {
  /** null — none can be set: the harness runs as it is set up, or never asks at all. */
  careful: string | null;
  /** null — nothing is said to the launch. */
  unasked: string | null;
  narrow: readonly string[];
}
const EDITS: Modes = { careful: "accept-edits", unasked: "full", narrow: ["accept-edits"] };
const SANDBOX: Modes = {
  careful: "workspace-write",
  unasked: "danger-full-access",
  narrow: ["read-only", "workspace-write"],
};

/** By bb's provider: a description may name another than its harness's own. */
const BB: Record<string, Modes> = {
  "acp-opencode": EDITS,
  "acp-antigravity": EDITS,
  pi: { careful: null, unasked: "full", narrow: [] },
  "claude-code": { careful: "auto", unasked: "full", narrow: ["accept-edits", "auto"] },
  codex: { careful: "auto", unasked: "auto", narrow: ["accept-edits", "auto"] },
};
const BRIDGE: Record<string, Modes> = {
  claude: {
    careful: "acceptEdits",
    unasked: "auto",
    narrow: ["acceptEdits", "manual", "dontAsk", "plan"],
  },
  codex: SANDBOX,
  dsh: SANDBOX,
  // Every mode but plan is launched with the confirmations skipped (orchestra-headless-agy.ts).
  agy: { careful: null, unasked: "auto", narrow: ["plan"] },
  pi: { careful: null, unasked: null, narrow: [] },
};
/** `orca agent launch` carries no mode: OpenCode runs by the person's own configuration. */
const AS_SET_UP: Modes = { careful: null, unasked: null, narrow: [] };

const modesOf = (own: Launcher, harness: string): Modes => {
  const { bb } = own.harnesses[harness];
  if (bb) return BB[bb.provider] ?? EDITS;
  return (own.adapter === "bridge" ? BRIDGE[harness] : undefined) ?? AS_SET_UP;
};

/** The key of a harness's own offer that carries its mode. */
const HEADLESS_KEY = {
  claude: "permission_mode",
  codex: "sandbox",
  agy: "mode",
  pi: null,
} as const;

/** The mode the description names; undefined — none. What the bridge wrote by itself is no
 * choice of the person's: only a value they changed in its card is. */
function namedMode(own: Launcher, harness: string): string | undefined {
  const { bb, dsh, headless } = own.harnesses[harness];
  const key = headless ? HEADLESS_KEY[headless.harness] : null;
  const named = bb?.permission_mode ?? dsh?.permission_mode ?? (key ? headless?.[key] : undefined);
  const { offers } = LAUNCHER_DEFAULTS;
  const written = offers[own.adapter][harness]?.[key ?? "permission_mode"];
  return own.auto && named === written ? undefined : (named ?? undefined);
}

export interface BirthMode {
  /** What the launch is told; null — nothing, the harness runs as it is set up. */
  mode: string | null;
  /** No action of the agent waits for a person. */
  unasked: boolean;
  /** The wider mode the description names and the machine does not permit. */
  held?: string;
}

export function birthMode(
  own: Launcher,
  harness: string,
  permitted: boolean,
): BirthMode | { code: string } {
  const { careful, unasked, narrow } = modesOf(own, harness);
  const named = namedMode(own, harness);
  if (permitted) {
    const mode = named ?? unasked;
    return { mode, unasked: named === undefined || !narrow.includes(named) };
  }
  if (named !== undefined && narrow.includes(named)) return { mode: named, unasked: false };
  if (careful === null) return { code: NEEDS_AUTO };
  return { mode: careful, unasked: false, ...(named === undefined ? {} : { held: named }) };
}

/** Whether this harness is raised only by the permission. */
export const onlyUnasked = (own: Launcher, harness: string): boolean =>
  "code" in birthMode(own, harness, false);

const raised = (own: Launcher): string[] =>
  Object.keys(own.harnesses).filter((h) => harnessRefusal(own.adapter, h) === null);

/** The harnesses of the description the machine does not raise, and the modes it does not give. */
export function withheldModes(own: Launcher): { needs: string[]; held: string[] } {
  const needs: string[] = [];
  const held: string[] = [];
  for (const h of raised(own)) {
    const got = birthMode(own, h, false);
    if ("code" in got) needs.push(h);
    else if (got.held) held.push(`${h}: ${got.held}`);
  }
  return { needs, held };
}

/** A build without the permission raised by this description with no confirmations, or as the
 * harness was set up: an unnamed mode was bb's full one, and dsh's own settings. */
export const unaskedBefore = (own: Launcher): boolean =>
  raised(own).some((h) => {
    const got = birthMode(own, h, false);
    if ("code" in got || got.held) return true;
    const { bb, dsh } = own.harnesses[h];
    return !!(bb && !bb.permission_mode) || !!(dsh && !dsh.permission_mode);
  });

/** The offer as this launch is told it. */
export function inMode<T extends BbSpec | DshSpec | HeadlessSpec>(spec: T, mode: string | null): T {
  if (mode === null) return spec;
  const key =
    "harness" in spec && !("provider" in spec) ? HEADLESS_KEY[spec.harness] : "permission_mode";
  return key ? { ...spec, [key]: mode } : spec;
}
