// A machine of paper for the probes of the door (graph @nks/nks-dev, #14570): an isolated HOME, a
// local server in place of GitHub and a stand-in core that speaks the contract of `install --json`
// and `login --json` (#14651). Nothing here reaches the network or the machine's own home.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { CORE } from "./door-kit-core.ts";

export { doorOn, event, NODE, paperMemory, PLAN, settle, WHOLE } from "./door-kit-door.ts";

export const TAG = "v99.1.0";

/** What the stand-in core does; read anew on every call. */
export interface Control {
  /** Lines of stdout of `install`; `$HOME` in them is the probe's home. */
  out?: unknown[];
  words?: string;
  exit?: number;
  /** Whether `install` puts the core home. */
  lays?: boolean;
  /** `install` never ends by itself. */
  hangs?: boolean;
  /** Lines of `login`; an exit after them unless `waits`. */
  login?: unknown[];
  loginExit?: number;
  waits?: boolean;
  /** `status --json`. */
  status?: unknown;
}

export interface Call {
  argv: string[];
  self: string;
  cwd: string;
  electron: string | null;
}

export interface Machine {
  root: string;
  home: string;
  /** Where the core lies once installed. */
  core: string;
  /** The plugin's own directory for files. */
  files: string;
  control(c: Control): void;
  /** Calls of `install` and `login` the core has had. */
  calls(): Call[];
  /** Requests the stand-in GitHub has had. */
  asked: string[];
  /** The way to GitHub is cut. */
  offline: boolean;
  /** Run when the probe ends, passed or not. */
  after: Array<() => Promise<void>>;
  /** The core is home already. */
  stands(text?: string): void;
}

/** `fn` on a machine of its own; the process environment is put back after. */
export async function onMachine(fn: (m: Machine) => Promise<void>): Promise<void> {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "bb-door-")));
  const home = join(root, "home");
  mkdirSync(home);
  const core = join(home, ".verstak-bridge", "verstak-bridge.mjs");
  const m: Machine = {
    root,
    home,
    core,
    files: join(root, "files"),
    // Atomic: a writeFileSync truncates first, and the stand-in core reads the file the moment
    // it starts — on a slow disk it could read an empty file between the two.
    control: (c) => {
      const file = join(root, "control.json");
      writeFileSync(`${file}.new`, JSON.stringify(c));
      renameSync(file + ".new", file);
    },
    calls: () => {
      const log = join(root, "calls.jsonl");
      if (!existsSync(log)) return [];
      return readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l) as Call);
    },
    asked: [],
    after: [],
    offline: false,
    stands: (text = CORE) => {
      mkdirSync(dirname(core), { recursive: true });
      writeFileSync(core, text);
    },
  };
  mkdirSync(m.files);
  m.control({});
  const server = createServer((req, res) => {
    m.asked.push(req.url ?? "");
    if (m.offline) return void req.socket.destroy();
    if (req.url === "/releases/latest")
      return void res.writeHead(302, { location: `/o/r/releases/tag/${TAG}` }).end();
    if (req.url === `/raw/${TAG}/skills/verstak/scripts/verstak-bridge.mjs`) return void res.end(CORE);
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const put: Record<string, string> = {
    HOME: home,
    USERPROFILE: home,
    DOOR_KIT: root,
    VERSTAK_BRIDGE_RELEASES_PAGE_URL: `${at}/releases/latest`,
    VERSTAK_BRIDGE_RAW_URL: `${at}/raw`,
    ELECTRON_RUN_AS_NODE: "1",
  };
  const was = Object.keys(put).map((k) => [k, process.env[k]] as const);
  Object.assign(process.env, put);
  try {
    await fn(m);
  } finally {
    for (const end of m.after) await end();
    for (const [k, v] of was)
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    rmSync(root, { recursive: true, force: true });
  }
}

export async function until(what: string, ok: () => boolean | Promise<boolean>, ms = 10_000): Promise<void> {
  for (const end = Date.now() + ms; !(await ok()); await new Promise((r) => setTimeout(r, 15)))
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
}
