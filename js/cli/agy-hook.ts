// Antigravity (agy) lifecycle hook — standalone small bundle (graph @nks/nks-dev, node #11537).
// Registered in agy-plugin/hooks.json on fail-open events only: PreInvocation, PostInvocation, Stop.
// Never talks to the network, never spawns a daemon, never blocks a turn: absent daemon -> exit 0.
import { connect } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";

import { envName, HOME_DIR, PRODUCT } from "../delivery/index.ts";
import {
  advanceTranscript,
  agyCursorDir,
  agyCursorPath,
  readAgyCursor,
  writeAgyCursor,
} from "../shared/agy-cursor.ts";
import { usageParamsOf } from "../shared/agy-transcript.ts";
import { SEAM_PROTOCOL, type SeamHookRequest, type SeamHookResponse } from "../shared/seam.ts";
import { seamSocketPath } from "../shared/seam-entrance.ts";
import { VERSION } from "../shared/version.ts";

type AgyEvent = "PreInvocation" | "PostInvocation" | "Stop";

const SOCKET_TIMEOUT_MS = Number(process.env[envName("AGY_HOOK_TIMEOUT_MS")]) || 300;
const HOOK_BUILD = `v${VERSION}+agy-hook`;

interface HookInput {
  conversationId?: string;
  cwd?: string;
  hookEventName?: string;
  modelName?: string;
  terminationReason?: string;
  transcriptPath?: string;
}

const passThrough = (event: AgyEvent): Record<string, unknown> =>
  event === "Stop" ? { decision: "stop" } : { injectSteps: [], terminationBehavior: "" };

const resolveEvent = (arg: string | undefined, input: HookInput): AgyEvent => {
  const raw = arg || input.hookEventName || "";
  return raw === "PreInvocation" || raw === "PostInvocation" || raw === "Stop"
    ? raw
    : "PostInvocation";
};

function sendToDaemon(
  socketPath: string,
  cwd: string,
  req: SeamHookRequest,
): Promise<SeamHookResponse | null> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v: SeamHookResponse | null): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      so.destroy();
      resolve(v);
    };
    const timer = setTimeout(() => finish(null), SOCKET_TIMEOUT_MS);
    timer.unref?.();
    const so = connect(socketPath);
    let buf = "";
    so.setEncoding("utf8");
    so.on("error", () => finish(null));
    so.on("close", () => finish(null));
    so.on("connect", () => {
      const hello = {
        t: "hello",
        seam: SEAM_PROTOCOL,
        product: PRODUCT,
        build: HOOK_BUILD,
        path: process.argv[1] ?? "",
        argv: [],
        env: {},
        cwd,
        pid: process.pid,
        probe: true,
        hook: req,
      };
      so.write(JSON.stringify(hello) + "\n");
    });
    so.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl < 0) return;
      try {
        const f = JSON.parse(buf.slice(0, nl).trim()) as { t?: string; hook?: SeamHookResponse };
        finish(f?.t === "welcome" && f.hook ? f.hook : null);
      } catch {
        finish(null);
      }
    });
  });
}

async function readStdin(): Promise<HookInput> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(String(c)));
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  try {
    return raw ? (JSON.parse(raw) as HookInput) : {};
  } catch {
    return {};
  }
}

async function main(): Promise<void> {
  const input = await readStdin();
  const event = resolveEvent(process.argv[2], input);
  const fallback = passThrough(event);
  try {
    const conv = typeof input.conversationId === "string" ? input.conversationId.trim() : "";
    if (!conv) return void process.stdout.write(JSON.stringify(fallback));
    const authDir = process.env[envName("BRIDGE_AUTH_DIR")] || join(homedir(), HOME_DIR);
    const cwd = typeof input.cwd === "string" && input.cwd ? input.cwd : process.cwd();
    const file = agyCursorPath(authDir, conv);
    const prev = readAgyCursor(file);
    let standingRefs = prev?.standing_refs?.length ? prev.standing_refs : undefined;
    let usage: Record<string, unknown> | undefined;
    if (
      (event === "PostInvocation" || event === "Stop") &&
      typeof input.transcriptPath === "string" &&
      input.transcriptPath
    ) {
      const next = advanceTranscript(input.transcriptPath, prev);
      if (!prev || next.offset !== prev.offset) writeAgyCursor(file, agyCursorDir(authDir), next);
      standingRefs = next.standing_refs.length ? next.standing_refs : undefined;
      usage = usageParamsOf(next, input.modelName) ?? undefined;
    }
    const reason = typeof input.terminationReason === "string" ? input.terminationReason : "";
    const reply = await sendToDaemon(seamSocketPath(authDir), cwd, {
      harness: "antigravity",
      event,
      conversation_id: conv,
      ...(standingRefs ? { standing_refs: standingRefs } : {}),
      ...(usage ? { usage } : {}),
      ...(event === "Stop" && reason ? { termination_reason: reason } : {}),
    });
    const out =
      event === "PreInvocation" && reply?.stop?.text
        ? {
            injectSteps: [{ errorMessage: { userMessage: reply.stop.text } }],
            terminationBehavior: "terminate",
          }
        : fallback;
    process.stdout.write(JSON.stringify(out));
  } catch {
    process.stdout.write(JSON.stringify(fallback));
  }
}

void main();
