// The stand-in core of door-kit.ts: it does what control.json of the probe says and logs its calls.
export const CORE = `// VERSION 99.1.0
import { appendFileSync, copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = process.env.DOOR_KIT;
const c = JSON.parse(readFileSync(join(root, "control.json"), "utf8"));
const argv = process.argv.slice(2);
const self = fileURLToPath(import.meta.url);
const say = (l) => process.stdout.write((typeof l === "string" ? l : JSON.stringify(l)) + "\\n");
if (argv[0] === "--version") say("99.1.0+kit");
else if (argv[0] === "status") say(c.status ?? { sessions: [] });
else if (argv[0] === "watchdog-exit") { process.stderr.write("listening on it\\n"); setInterval(() => {}, 1000); }
else {
  appendFileSync(join(root, "calls.jsonl"), JSON.stringify({ argv, self, cwd: process.cwd(), electron: process.env.ELECTRON_RUN_AS_NODE ?? null }) + "\\n");
  if (argv[0] === "install") {
    for (const l of c.out ?? []) say(l);
    if (c.words) process.stderr.write(c.words + "\\n");
    const home = join(process.env.HOME, ".verstak-bridge", "verstak-bridge.mjs");
    if (c.lays && !argv.includes("--plan") && self !== home) { mkdirSync(dirname(home), { recursive: true }); copyFileSync(self, home); }
    if (c.hangs) setInterval(() => {}, 1000);
    else process.exitCode = c.exit ?? 0;
  } else if (argv[0] === "login") {
    for (const l of c.login ?? []) say(l);
    if (c.words) process.stderr.write(c.words + "\\n");
    if (c.waits) setInterval(() => {
      const now = JSON.parse(readFileSync(join(root, "control.json"), "utf8"));
      if (now.waits) return;
      for (const l of now.login ?? []) say(l);
      process.exit(now.loginExit ?? 0);
    }, 20);
    else process.exitCode = c.loginExit ?? 0;
  }
}
`;
