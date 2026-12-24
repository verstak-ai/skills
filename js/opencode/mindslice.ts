// The rules of the start into an OpenCode session's system (graph @nks/nks-dev, #9817, #14597): the
// session's own bridge composes them — at a root's start and after a compaction. startrules.ts keeps
// them in every request. What the graph did not give the bridge lays with a later tool answer itself.
import { AGENT_RECORDS, COVER, COVER_MIGRATE, method } from "../delivery/index.ts";
import { findBindingUpward } from "../shared/binding.ts";
import type { Bridge } from "../shared/bridge-client.ts";
import { consumeCoverMigrationNotice } from "../shared/folderreg.ts";
import { words } from "../shared/lang.ts";

/** Longer than the bridge's own wait for a cold graph (stagestart.ts). */
const RULES_MS = 12_000;
/** A system block is not cut as a tool's answer is: all the rules at once. */
const SYSTEM_BYTES = 400_000;

export async function armCompaction(bridge: Bridge | null): Promise<void> {
  await bridge
    ?.request(method("context-restored"), {}, { timeoutMs: 10_000, service: true })
    .catch(() => {});
}

export async function rulesBy(
  bridge: Pick<Bridge, "request">,
  o: { dir?: string | null; authDir?: string; seatedRole?: string | null } = {},
): Promise<string> {
  const ask = { phase: "start", cwd: o.dir, limit: SYSTEM_BYTES, whole: true };
  const got = (await bridge
    .request(method("stage"), ask, { timeoutMs: RULES_MS })
    .catch(() => null)) as { text?: unknown } | null;
  const role = o.seatedRole?.replace(/^#/, "");
  const bound = role && o.dir ? findBindingUpward(o.dir, COVER, o.authDir) : null;
  const steward = String(bound?.data.agent_role ?? "").replace(/^#/, "");
  const mig =
    bound && COVER.bindingFile && role === steward
      ? consumeCoverMigrationNotice(bound.dir, o.authDir)
      : null;
  const migWord =
    mig && COVER.bindingFile
      ? words(COVER_MIGRATE).notice(COVER.bindingFile, COVER.file, mig.dropped.join(", "))
      : null;
  // A bridge older than this plugin passes the question on to the server and brings no text of its
  // own: said aloud, not passed in silence.
  const rules = typeof got?.text === "string" ? got.text : words(AGENT_RECORDS).noAnswer();
  return [migWord, rules].filter(Boolean).join("\n\n");
}

export interface RulesDoors {
  bridgeOf: (s: string) => Bridge | null;
  heldRole: (s: string) => string | null;
  directoryOf: (s: string) => string | null | Promise<string | null>;
  authDir: () => string;
}

/** compacted — the cover's migration was said at the start already. */
export function createRulesReader(
  d: RulesDoors,
): (s: string, compacted?: boolean) => Promise<string> | null {
  return (s, compacted = false) => {
    const bridge = d.bridgeOf(s);
    if (!bridge) return null;
    return Promise.resolve(d.directoryOf(s)).then((dir) =>
      rulesBy(bridge, {
        dir,
        authDir: d.authDir(),
        seatedRole: compacted ? null : d.heldRole(s),
      }),
    );
  };
}
