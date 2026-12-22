// Standalone launchd seat-holder for `watchdog-openclaw` (graph @nks/nks-dev,
// nodes #13508, #13509): starts the in-process bridge engine and stands on the
// configured realm/karta so the standing outlives OpenClaw restarts under launchd.
import { createInterface } from "node:readline";
import { PassThrough } from "node:stream";

import { readArgs } from "../bridge/config.ts";
import { installCrashWords, startEngine } from "../bridge/engine.ts";
import { heldKey, localSocketPathOf } from "../bridge/hold.ts";
import { openSession } from "../bridge/session.ts";
import { CLIENTS, tool } from "../delivery/index.ts";
import { type OpenClawArgs } from "./openclaw-args.ts";

export interface HeldOpenClawSeat {
  key: string;
  path: string;
  authDir: string;
  leave: (why: string) => Promise<void>;
}

interface RpcResponse {
  id?: number;
  error?: { message?: string };
  result?: { isError?: boolean; content?: { type?: string; text?: string }[] };
}

function callSession(
  input: PassThrough,
  waiters: Map<number, (msg: RpcResponse) => void>,
  id: number,
  method: string,
  params: Record<string, unknown>,
  timeoutMs: number,
): Promise<RpcResponse> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      waiters.delete(id);
      reject(new Error(`${method} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    waiters.set(id, (msg) => {
      clearTimeout(timer);
      resolve(msg);
    });
    input.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}

function responseText(msg: RpcResponse): string {
  if (msg.error?.message) return msg.error.message;
  const text = (msg.result?.content ?? [])
    .map((c) => (typeof c.text === "string" ? c.text : ""))
    .filter(Boolean)
    .join("\n")
    .trim();
  return text || "stand failed";
}

/**
 * Stand on (realm, karta) inside this process under launchd: resumes an existing
 * .hold record on restart or takes the seat cleanly, opening the local Door socket.
 */
export async function holdSeatForOpenClaw(args: OpenClawArgs): Promise<HeldOpenClawSeat> {
  const bridgeArgv = [
    ...(args.server ? [args.server] : []),
    "--no-browser",
    "--auth-dir",
    args.authDir,
  ];
  const cfg = readArgs(bridgeArgv);
  startEngine(cfg, { freshness: false });
  installCrashWords();

  const input = new PassThrough();
  const output = new PassThrough();
  const waiters = new Map<number, (msg: RpcResponse) => void>();
  const rl = createInterface({ input: output, terminal: false });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed) as RpcResponse;
      if (typeof msg.id === "number") {
        const w = waiters.get(msg.id);
        if (w) {
          waiters.delete(msg.id);
          w(msg);
        }
      }
    } catch {
      /* ignore non-JSON output */
    }
  });

  const session = openSession({ input, output });
  const rpcTimeout = Math.max(30_000, cfg.timeoutMs);
  const cleanup = async (why: string): Promise<void> => {
    rl.close();
    await session.leave(why);
    input.end();
  };

  try {
    const init = await callSession(
      input,
      waiters,
      1,
      "initialize",
      {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: CLIENTS.watchdog, version: "1" },
      },
      rpcTimeout,
    );
    if (init.error) throw new Error(responseText(init));
    input.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

    const standArgs: Record<string, unknown> = {
      realm: args.realm,
      karta: args.karta,
      ...(args.name ? { name: args.name } : {}),
      ...(args.model ? { model: args.model } : {}),
      ...(args.status !== undefined ? { status: args.status } : {}),
      ...(args.take ? { take: true } : {}),
    };
    const res = await callSession(
      input,
      waiters,
      2,
      "tools/call",
      { name: tool("stand"), arguments: standArgs },
      rpcTimeout,
    );
    const key = heldKey();
    if (res.error || res.result?.isError || !key) throw new Error(responseText(res));
    return {
      key,
      path: localSocketPathOf(key),
      authDir: args.authDir,
      leave: cleanup,
    };
  } catch (e) {
    await cleanup("openclaw stand failed").catch(() => {});
    throw e;
  }
}
