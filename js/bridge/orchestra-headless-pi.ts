// pi without a window (graph @nks/nks-dev, nodes #12904, #12902 — pi 1.8.0): `pi -p --mode json`
// in the run's tree, the session id ours (--session-id, bound to the directory), the delivery's
// extension loaded with -e — it raises the bridge with pi's environment, the call's pair in it.
// The first event is the session header; the turn ends with agent_end, and its last assistant
// message's stopReason says how — pi exits 0 even when the model failed. The continuation is
// `--session <id>` from the same tree.
import { existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";

import { PI_EXTENSION_FILE, SKILL_SET } from "../delivery/index.ts";
import { DEFAULT_MODEL, modelFlag } from "./orchestra-defaults.ts";
import type { HeadlessKind, TurnRead } from "./orchestra-headless-types.ts";

const file = (p: string): boolean => existsSync(p) && statSync(p).isFile();

/** The delivery's extension: the one pi itself loads from the set's git package — the same
 * path, so pi loads it once — else the one beside the bridge's own delivery. */
function extensionOf(): string | null {
  const agent = process.env.PI_CODING_AGENT_DIR?.trim() || join(homedir(), ".pi", "agent");
  const own = resolve(process.argv[1] ?? "");
  return (
    [
      join(agent, "git", "github.com", SKILL_SET, "extensions", PI_EXTENSION_FILE),
      resolve(dirname(own), "..", "..", "..", "extensions", PI_EXTENSION_FILE),
    ].find(file) ?? null
  );
}

const lastStop = (messages: unknown): string | undefined => {
  if (!Array.isArray(messages)) return undefined;
  const last = [...messages]
    .reverse()
    .find((m) => (m as { role?: unknown })?.role === "assistant") as
    { stopReason?: unknown } | undefined;
  return typeof last?.stopReason === "string" ? last.stopReason.slice(0, 64) : undefined;
};

export const PI: HeadlessKind = {
  keys: ["extension"],
  extras(offer) {
    const v = offer.extension;
    if (v === undefined) return { extension: null };
    return typeof v === "string" && isAbsolute(v.trim()) ? { extension: v.trim() } : null;
  },
  model: (m) => {
    if (m === DEFAULT_MODEL) return true;
    const at = m.indexOf("/");
    return at > 0 && at < m.length - 1 && !/\s/.test(m);
  },
  ready(spec) {
    const extension = spec.extension ?? extensionOf();
    return extension && file(extension)
      ? { found: { extension } }
      : { code: "pi_extension_missing" };
  },
  // --name is the session's display name: the launch's mark rides there (pi 1.8.0 takes it with
  // --session too).
  markFlag: "--name",
  mark: (value) => value,
  presetSession: true,
  argv: ({ found, model, brief, session, resume, mark }) => [
    "-p",
    "--mode",
    "json",
    ...modelFlag(model),
    ...(resume ? ["--session", String(session)] : ["--session-id", String(session)]),
    "--name",
    mark,
    "-e",
    found.extension,
    brief,
  ],
  turn(events) {
    const out: TurnRead = {};
    let stop: string | undefined;
    for (const e of events) {
      if (e.type === "session" && typeof e.id === "string" && e.id && !out.session)
        out.session = e.id.slice(0, 128);
      if (e.type === "message_end") stop = lastStop([e.message]) ?? stop;
      if (e.type === "agent_end") {
        stop = lastStop(e.messages) ?? stop;
        out.final = stop === "stop" ? "completed" : (stop ?? "no_stop_reason");
      }
    }
    return out;
  },
};
