// Bind file-backed adapters to a hook or a live pi session, never to cwd
// (graph @nks/nks-dev, #15094).
import { randomUUID } from "node:crypto";

import { envName } from "../delivery/index.ts";
import { isCodexClient, OPENCODE_CLIENT, PI_CLIENT } from "../shared/clients.ts";
import { type Adapter, type Evidence, turnEvidence, validId } from "../shared/oracle-evidence.ts";
import { envOf, scoped } from "../shared/scope.ts";
import { SERVICE_ID } from "../shared/serviceid.ts";
import { harnessName } from "./client.ts";
import { sessionOfBridge } from "./holdrecord.ts";
import { type OracleCallOpts, readTranscriptTailBytes } from "./oracle-context.ts";
import { parseEvents } from "./oracle-events.ts";

type Source = { session: string; adapter: Adapter; path: string };
const hook = scoped(() => ({ current: undefined as Source | undefined }));
export function bindSource(adapter: Adapter, session: string, path?: string) {
  hook.current = validId(session) && path ? { adapter, session, path } : undefined;
}

function readPlugin(value: unknown, session: string) {
  const v = value as Evidence | undefined;
  if (
    !v ||
    v.session !== session ||
    v.adapter !== "opencode" ||
    !validId(v.turn) ||
    !Array.isArray(v.events) ||
    v.events.length > 16
  )
    return;
  const t = turnEvidence("opencode", session, v.turn);
  for (const e of v.events) {
    if (e?.kind === "word") t.word(e.origin === "agent" ? "agent" : "unknown");
    if (e?.kind === "exec") {
      t.request(e.call_id, e.tool);
      if (e.status !== "requested")
        t.result(e.call_id, e.exit_code, e.status === "failed" ? true : undefined);
    }
  }
  return t.snapshot();
}

// OpenCode transfers a snapshot over its private service call before the tool call.
const pending = scoped(() => ({
  entry: undefined as { ref: string; value: Evidence; at: number } | undefined,
}));
export function stagePluginEvidence(id: unknown, value: unknown) {
  const session = sessionOfBridge();
  if (
    harnessName() !== OPENCODE_CLIENT ||
    !session ||
    typeof id !== "string" ||
    !id.startsWith(SERVICE_ID)
  )
    return {};
  const data = readPlugin(value, session);
  pending.entry = data ? { ref: randomUUID(), value: data, at: Date.now() } : undefined;
  return { ref: pending.entry?.ref };
}

export function evidenceFor(
  opts: OracleCallOpts,
  meta?: { leaf?: string; evidence_ref?: unknown },
) {
  const name = harnessName();
  const sid = opts.sessionId || sessionOfBridge();
  if (opts.trigger && opts.trigger !== "tool") {
    return opts.trigger === "session_end" && !opts.turn && opts.evidence?.session === sid
      ? opts.evidence
      : undefined;
  }
  if (name === OPENCODE_CLIENT) {
    const entry = pending.entry;
    if (
      !entry ||
      entry.ref !== meta?.evidence_ref ||
      entry.value.session !== sid ||
      Date.now() - entry.at > 10000
    )
      return;
    pending.entry = undefined;
    return entry.value;
  }
  if (name === PI_CLIENT) {
    const path = envOf(envName("HARNESS_TRANSCRIPT"));
    return sid && path && validId(meta?.leaf)
      ? parseEvents("pi", sid, readTranscriptTailBytes(path), meta.leaf)
      : undefined;
  }
  const source = hook.current;
  if (!source || (sid && source.session !== sid)) return;
  if (source.adapter === "codex" && !isCodexClient(name)) return;
  return parseEvents(source.adapter, source.session, readTranscriptTailBytes(source.path));
}
