// The rules of a stage before its first call in OpenCode (graph @nks/nks-dev, nodes #14597, #14600):
// the plugin asks the session's own bridge about a call of a shell, an edit or a subagent. A stop is
// a throw from "execute.before" — its text is what the model reads; an edit's rules ride its answer.
// The bridge's own tools are told by the bridge. No bridge or no answer — the call goes.
import { method } from "../delivery/index.ts";
import type { Bridge } from "../shared/bridge-client.ts";
import { stagesOfCall } from "../shared/stagejudge.ts";
import type { Context } from "./plugin.ts";

const ASK_MS = 5_000;
type Part = { type?: string; text?: string };

export async function setupStages(
  ctx: Context,
  opts: {
    bridgeOf: (session: string) => Bridge | null;
    directoryOf: (session: string) => string | null | Promise<string | null>;
  },
): Promise<void> {
  const ask = async (session: string, phase: "before" | "after", tool: string, input: unknown) => {
    const args = (input ?? {}) as Record<string, unknown>;
    const bridge = opts.bridgeOf(session);
    const told = stagesOfCall(tool, args, null);
    // After a call only an edit is told.
    if (!bridge || !told.length || (phase === "after" && told[0] !== "edit")) return null;
    const cwd = typeof args.workdir === "string" ? args.workdir : await opts.directoryOf(session);
    const got = (await bridge
      .request(
        method("stage"),
        { tool, input: { command: args.command }, cwd, phase },
        { timeoutMs: ASK_MS },
      )
      .catch(() => null)) as { text?: unknown; halt?: unknown } | null;
    return typeof got?.text === "string" && got.text ? { text: got.text, halt: !!got.halt } : null;
  };
  await ctx.tool.hook("execute.before", async (t) => {
    const got = await ask(String(t.sessionID), "before", t.tool, t.input);
    if (got?.halt) throw new Error(got.text);
  });
  await ctx.tool.hook("execute.after", async (t) => {
    if (t.status !== "completed") return;
    const got = await ask(String(t.sessionID), "after", t.tool, t.input);
    if (!got) return;
    const result = t.result as unknown as { content?: string | Part[] };
    const { content } = result;
    t.result = {
      ...result,
      content:
        typeof content === "string"
          ? `${content}\n\n${got.text}`
          : [...(content ?? []), { type: "text", text: got.text }],
    } as unknown as typeof t.result;
  });
}
