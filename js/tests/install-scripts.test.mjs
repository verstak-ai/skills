// The first installation by a line (graph @nks/nks-dev, nodes #14570, #14649–#14654): install.sh
// on the shells of this machine, against a stand-in for the releases page and the raw host and a
// stand-in bridge that prints its arguments — nothing here reaches GitHub or the machine's own
// home. install.ps1 is judged by its text here and by the Windows runner of Platforms CI.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";

import {
  BRIDGE_FILE,
  BRIDGE_SKILL,
  envName,
  HOME_BRIDGE_FILE,
  SKILL_SET,
} from "../delivery/product.ts";
import { REPO } from "./built.mjs";

const TAG = "v5.1.0";
const CORE = `skills/${BRIDGE_SKILL}/scripts/${BRIDGE_FILE}`;
const SCRIPT = join(REPO, "install.sh");
/** PowerShell 7 on PATH, where it stands (the Windows runner, a machine with it); absent — the .ps1 probes skip themselves. */
const PWSH =
  spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-Command", "exit 0"], { timeout: 20_000 })
    .status === 0;

const OTHER = new RegExp("is" + "kron|[\\u0400-\\u04FF]", "iu");
const NODE_DIR = dirname(process.execPath);
const PAGE = envName("BRIDGE_RELEASES_PAGE_URL");
const RAW = envName("BRIDGE_RAW_URL");

/** The sh script runs on a POSIX shell: on Windows it is judged by its text and by PowerShell below. */
const NOT_HERE =
  process.platform === "win32" &&
  "the sh script needs a POSIX shell: not on Windows (judged by its text)";
/** The shells this platform promises; a name missing here is not a failure of the script. */
const SHELLS = [
  "/bin/sh",
  "/bin/bash",
  "/bin/dash",
  "/usr/bin/local/bin/dash",
  "/opt/homebrew/bin/dash",
]
  .filter((p) => spawnSync("test", ["-x", p]).status === 0)
  .map((path) => ({ path, name: path.split("/").pop() }));

/** The stand-in bridge: it prints its arguments and ends with the code the probe named. */
const BRIDGE = `#!/usr/bin/env node
console.log("BRIDGE " + JSON.stringify(process.argv.slice(2)) + " — ünïcödé");
process.exitCode = Number(process.env.FAKE_EXIT ?? 0);
//${"-".repeat(300_000)}
`;

/** The stand-in source; its fields are the faults, changed between runs. */
async function startSource() {
  const s = { location: `/x/releases/tag/${TAG}`, file: "whole", hits: [] };
  const server = createServer((req, res) => {
    s.hits.push(req.url ?? "");
    if (req.url === "/page") return void res.writeHead(302, { location: s.location }).end();
    if (req.url !== `/raw/${TAG}/${CORE}` || s.file === "absent")
      return void res.writeHead(404).end("no\n");
    const body = Buffer.from(s.file === "whole" ? BRIDGE : BRIDGE.slice(0, 200));
    res.writeHead(200, { "content-length": body.length });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const at = `http://127.0.0.1:${server.address().port}`;
  // The object itself: a probe changes its faults between runs, and the handler reads them.
  s.env = { [PAGE]: `${at}/page`, [RAW]: `${at}/raw` };
  s.stop = async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  };
  return s;
}

/** A machine of paper: its own home and temporary directory; PATH with node, or without. */
function machine(withNode) {
  const root = mkdtempSync(join(tmpdir(), "verstak-install-script-"));
  const home = join(root, "home");
  const tmp = join(root, "tmp");
  mkdirSync(home);
  mkdirSync(tmp);
  const bin = join(root, "bin");
  mkdirSync(bin);
  // The shells and the tools the script names; node only where the machine has it.
  for (const tool of ["sh", "bash", "curl", "wget", "mktemp", "sed", "head", "tr", "rm", "printf"])
    for (const dir of ["/bin", "/usr/bin", "/opt/homebrew/bin", "/usr/local/bin"])
      try {
        const to = join(dir, tool);
        const st = spawnSync("test", ["-x", to]).status === 0;
        if (st) {
          const path = join(bin, tool);
          try {
            writeFileSync(path, `#!/bin/sh\nexec "${to}" "$@"\n`);
            chmodSync(path, 0o755);
          } catch {
            /* exists */
          }
          break;
        }
      } catch {
        /* not here */
      }
  if (withNode) {
    writeFileSync(join(bin, "node"), `#!/bin/sh\nexec "${process.execPath}" "$@"\n`);
    chmodSync(join(bin, "node"), 0o755);
  }
  return {
    root,
    home,
    tmp,
    env: {
      HOME: home,
      TMPDIR: tmp,
      PATH: `${bin}${delimiter}/usr/bin${delimiter}/bin`,
      LC_ALL: "C",
    },
    clean: () => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }),
  };
}

/** The script under a shell of paper; async, so this process's stand-in source keeps answering. */
function run(m, source, script = SCRIPT, args = [], extra = {}) {
  const env = { ...m.env, ...(source ? source.env : {}), ...extra };
  for (const k of Object.keys(env))
    if (k.startsWith(envName("")) && !(k in (source?.env ?? {})) && !(k in extra)) delete env[k];
  return new Promise((resolve) => {
    const child = spawn("/bin/sh", [script, ...args], { env, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({ status: null, stdout: out, stderr: `${err}\n${e.message}` });
    });
    child.stdout.setEncoding("utf8").on("data", (c) => (out += c));
    child.stderr.setEncoding("utf8").on("data", (c) => (err += c));
    const timer = setTimeout(() => child.kill("SIGKILL"), 60_000);
    child.on("close", (status, signal) => {
      clearTimeout(timer);
      resolve({ status: signal ? null : status, stdout: out, stderr: err });
    });
  });
}

test("the scripts name the delivery's own addresses, variables and bridge, in English only", () => {
  const sh = readFileSync(SCRIPT, "utf8");
  const ps = readFileSync(join(REPO, "install.ps1"), "utf8");
  for (const [name, text] of [
    ["install.sh", sh],
    ["install.ps1", ps],
  ]) {
    assert.doesNotMatch(text, OTHER, name);
    for (const own of [
      `https://github.com/${SKILL_SET}/releases/latest`,
      `https://raw.githubusercontent.com/${SKILL_SET}`,
      CORE,
      envName("BRIDGE_RELEASES_PAGE_URL"),
      envName("BRIDGE_RAW_URL"),
      "Node 22 or newer",
    ])
      assert.ok(text.includes(own), `${name}: ${own}`);
  }
  assert.match(sh, /^#!\/bin\/sh$/m);
  // The body is a function the closed braces of the last line call: a cut script runs nothing.
  assert.match(sh.trimEnd(), /\n\}\n\n\{ verstak_install "\$@"; \}$/);
  assert.match(ps, /if \(\$true\) \{ & \{[\s\S]*\} @args \}\s*$/);
  // A bridge of the person's home is named by the delivery's names.
  assert.ok(sh.includes(HOME_BRIDGE_FILE) && ps.includes(HOME_BRIDGE_FILE));
});

test("a person takes the scripts from the published release, never from main", () => {
  const workflow = readFileSync(join(REPO, ".github/workflows/release-please.yml"), "utf8");
  const job = workflow.slice(workflow.indexOf("install-scripts:"));
  assert.match(job, /needs: release-please/);
  assert.match(job, /if: \$\{\{ needs\.release-please\.outputs\.release_created == 'true' \}\}/);
  assert.match(job, /ref: \$\{\{ needs\.release-please\.outputs\.tag_name \}\}/);
  assert.match(job, /gh release upload "\$RELEASE_TAG" install\.sh install\.ps1 --clobber/);
  assert.match(job, /releases\/download\/\$RELEASE_TAG\/\$name/);
  // The home of the skill and the first line name the release's address too.
  for (const p of ["README.md", "SETUP.md"])
    assert.match(readFileSync(join(REPO, p), "utf8"), /releases\/latest\/download\/install\.sh/, p);
});

for (const shell of SHELLS)
  test(
    `${shell.name}: install.sh parses, and one cut short runs nothing`,
    { skip: NOT_HERE },
    async () => {
      assert.equal(spawnSync(shell.path, ["-n", SCRIPT]).status, 0, `${shell.name} -n`);
      const m = machine(true);
      const source = await startSource();
      const lines = readFileSync(SCRIPT, "utf8").split("\n");
      const cut = join(m.root, "cut.sh");
      writeFileSync(cut, lines.slice(0, Math.floor(lines.length * 0.6)).join("\n"));
      try {
        const r = spawnSync(shell.path, [cut], { env: m.env, encoding: "utf8", timeout: 20_000 });
        assert.notEqual(r.status, 0, "a cut script does not pass");
        assert.deepEqual(source.hits, [], "nothing was asked of the source");
        assert.deepEqual(readdirSync(m.tmp), [], "no temporary directory was made");
      } finally {
        await source.stop();
        m.clean();
      }
    },
  );

for (const [what, withNode, set, says] of [
  ["no Node", false, {}, /Node 22 or newer is needed, and it is not in PATH/],
  ["Node 18", "18", {}, /Node 22 or newer is needed, and this one is 18\.20\.1/],
])
  test(
    `${what}: refused before the first download, in words, with what to do`,
    { skip: NOT_HERE },
    async () => {
      const m = machine(withNode === true);
      if (withNode === "18") {
        writeFileSync(
          join(m.root, "bin", "node"),
          `#!/bin/sh\ncase "$1" in -p) echo 18.20.1 ;; esac\n`,
        );
        chmodSync(join(m.root, "bin", "node"), 0o755);
      }
      const source = await startSource();
      try {
        const r = await run(m, source, SCRIPT, [], set);
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(r.stderr, says);
        assert.match(r.stderr, /Nothing on this computer was changed\./);
        assert.match(r.stderr, /Install Node 22 or newer \(https:\/\/nodejs\.org\/\)/);
        assert.deepEqual(source.hits, [], "the source was not asked");
        assert.deepEqual(readdirSync(m.tmp), []);
      } finally {
        await source.stop();
        m.clean();
      }
    },
  );

test(
  "the fresh tag's bridge is taken from the raw host and run with the person's flags",
  { skip: NOT_HERE },
  async () => {
    const m = machine(true);
    const source = await startSource();
    try {
      const r = await run(m, source, SCRIPT, ["--no-modify-path", "--plan"]);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /^BRIDGE \["install","--no-modify-path","--plan"\] — ünïcödé$/m);
      assert.deepEqual(source.hits, ["/page", `/raw/${TAG}/${CORE}`]);
      assert.deepEqual(readdirSync(m.tmp), [], "the downloaded file is gone");
      assert.deepEqual(readdirSync(m.home), [], "the script itself lays nothing home");
      // The bridge's exit code is the script's.
      const again = await run(m, source, SCRIPT, [], { FAKE_EXIT: "4" });
      assert.equal(again.status, 4, again.stdout + again.stderr);
    } finally {
      await source.stop();
      m.clean();
    }
  },
);

test(
  "a source set by the environment is named; a page naming no tag refuses before a download",
  { skip: NOT_HERE },
  async () => {
    const m = machine(true);
    const source = await startSource();
    try {
      const r = await run(m, source, SCRIPT, ["--plan"]);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(
        r.stderr,
        /The source is set by the environment: VERSTAK_BRIDGE_RELEASES_PAGE_URL - http:\/\/127\.0\.0\.1:\d+\/page, VERSTAK_BRIDGE_RAW_URL - http:\/\/127\.0\.0\.1:\d+\/raw/,
      );
      source.location = "";
      const refused = await run(m, source, SCRIPT, ["--plan"]);
      assert.equal(refused.status, 1, refused.stdout + refused.stderr);
      assert.match(
        refused.stderr,
        /the latest release is not known from http:\/\/127\.0\.0\.1:\d+\/page/,
      );
      assert.equal(source.hits.at(-1), "/page");
      source.location = `/x/releases/tag/${TAG}`;
      source.file = "absent";
      const gone = await run(m, source, SCRIPT, ["--plan"]);
      assert.equal(gone.status, 1, gone.stdout + gone.stderr);
      assert.match(
        gone.stderr,
        /not downloaded: http:\/\/127\.0\.0\.1:\d+\/raw\/v5\.1\.0\/skills\/verstak\/scripts\/verstak-bridge\.mjs/,
      );
      assert.deepEqual(readdirSync(m.tmp), []);
    } finally {
      await source.stop();
      m.clean();
    }
  },
);

/** PowerShell's own parser over a file: its errors, empty when the file parses. */
function parseErrors(file) {
  const script = `$t=$null; $e=$null; [System.Management.Automation.Language.Parser]::ParseFile('${file.replaceAll("'", "''")}', [ref]$t, [ref]$e) | Out-Null; $e | ForEach-Object { $_.Message }; if ($e.Count) { exit 1 }`;
  const r = spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-Command", script], {
    encoding: "utf8",
    timeout: 60_000,
  });
  if (r.error) return [r.error.message];
  return r.status === 0 ? [] : (r.stdout + r.stderr).trim().split("\n").filter(Boolean);
}

test(
  "install.ps1 parses whole in PowerShell, and one cut short does not parse",
  { skip: !PWSH },
  (t) => {
    const dir = mkdtempSync(join(tmpdir(), "verstak-install-ps-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const script = join(REPO, "install.ps1");
    assert.deepEqual(parseErrors(script), []);
    const lines = readFileSync(script, "utf8").split("\n");
    const cut = join(dir, "cut.ps1");
    writeFileSync(cut, lines.slice(0, Math.floor(lines.length * 0.6)).join("\n"));
    assert.ok(
      parseErrors(cut).length > 0,
      "a cut script must not parse: it would run half of an installation",
    );
  },
);
