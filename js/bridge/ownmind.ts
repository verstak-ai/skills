// Full-capability service reads for personal mind and graph standards when a bridge session runs
// under a narrowed profile without the settings group (graph @nks/nks-dev: #13150, #13152, #13154).
// Opens a short-lived MCP session without X-Capabilities (like orchestra-own.ts) so the "me" and
// "realm" tools confirm the account's own @handle/mind instead of trusting a bare "mind" alias.
import { type McpCallResult, type McpSession, mcpSession } from "../shared/mcpsession.ts";
import { type MindCall, ownMindAddress } from "../shared/mindslice.ts";
import { scoped } from "../shared/scope.ts";
import { ensureAuth } from "./auth.ts";
import { callTool } from "./call.ts";
import { hasSettings } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { throughGate } from "./returngate.ts";
import { usableTokens } from "./tokens.ts";
import { bearer } from "./transport.ts";
import { throughWindow } from "./windowfetch.ts";

const BURST_CLOSE_MS = 250;

const burst = scoped(() => ({
  session: null as McpSession | null,
  opening: null as Promise<McpSession> | null,
  timer: null as ReturnType<typeof setTimeout> | null,
  inflight: 0,
}));

async function accessToken(): Promise<string | null> {
  if (CFG.pat) return CFG.pat;
  const fast = usableTokens();
  if (fast?.access_token) return fast.access_token;
  return ensureAuth(null, { interactive: false })
    .then((t) => t.access_token)
    .catch(() => bearer());
}

async function openFullSession(client: string): Promise<McpSession> {
  const token = await accessToken();
  if (!CFG.serverUrl || !token) throw new Error("no key to the server");
  const s = mcpSession(CFG.serverUrl, token, client, throughWindow);
  await throughGate(CFG.serverUrl, () => s.open(), "open");
  return s;
}

/** Execute `fn` against `callTool` when settings are open, else a lazy short-lived full MCP session. */
export async function withFullCapMindCall<T>(
  fn: (call: MindCall) => Promise<T>,
  client = "bridge-slice",
): Promise<T> {
  if (hasSettings()) return fn(callTool);
  let session: McpSession | null = null;
  let opening: Promise<McpSession> | null = null;
  const call: MindCall = async (name, args) => {
    if (!session) {
      opening ??= openFullSession(client).finally(() => {
        opening = null;
      });
      session = await opening;
    }
    return session.callResult(name, args);
  };
  try {
    return await fn(call);
  } finally {
    await (session as McpSession | null)?.close();
  }
}

/** Confirmed @handle/mind address for this account, even in a narrow session without settings. */
export async function resolveOwnMindAddress(client = "memory-sync"): Promise<string | null> {
  try {
    return await withFullCapMindCall((call) => ownMindAddress(call), client);
  } catch {
    return null;
  }
}

function scheduleBurstClose(target: McpSession): void {
  if (burst.timer) clearTimeout(burst.timer);
  burst.timer = setTimeout(() => {
    burst.timer = null;
    if (burst.inflight > 0) return;
    if (burst.session === target) burst.session = null;
    void target.close();
  }, BURST_CLOSE_MS);
  burst.timer.unref?.();
}

/** Burst-shared full-capability call for back-to-back OpenCode service slice reads (#13152). */
export async function burstFullCapCall(
  name: string,
  args: Record<string, unknown>,
): Promise<McpCallResult> {
  if (burst.timer) {
    clearTimeout(burst.timer);
    burst.timer = null;
  }
  let s = burst.session;
  if (!s) {
    burst.opening ??= openFullSession("opencode-slice")
      .then((opened) => {
        burst.session = opened;
        return opened;
      })
      .finally(() => {
        burst.opening = null;
      });
    s = await burst.opening;
  }
  if (burst.timer) {
    clearTimeout(burst.timer);
    burst.timer = null;
  }
  burst.inflight++;
  try {
    const res = await s.callResult(name, args);
    burst.inflight = Math.max(0, burst.inflight - 1);
    if (burst.inflight === 0) {
      if (burst.session === s) scheduleBurstClose(s);
      else void s.close();
    }
    return res;
  } catch (e) {
    burst.inflight = Math.max(0, burst.inflight - 1);
    if (burst.session === s) burst.session = null;
    if (burst.timer) {
      clearTimeout(burst.timer);
      burst.timer = null;
    }
    if (burst.inflight === 0) void s.close();
    throw e;
  }
}
