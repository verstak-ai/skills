// A harness hook's one message to the machine's daemon (graph @nks/nks-dev, nodes #11537,
// #12751): a probe hello carrying the hook request, the welcome's hook answer back. Never spawns
// a daemon, never waits past its timeout: no daemon or no answer — null.
import { connect } from "node:net";

import { PRODUCT } from "../delivery/product.ts";
import type { SeamHookRequest, SeamHookResponse } from "./seam.ts";
import { SEAM_PROTOCOL } from "./seam-protocol.ts";

export function sendHook(
  socketPath: string,
  cwd: string,
  build: string,
  req: SeamHookRequest,
  timeoutMs: number,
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
    const timer = setTimeout(() => finish(null), timeoutMs);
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
        build,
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
