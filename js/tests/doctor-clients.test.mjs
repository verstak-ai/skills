// doctor's summary of the machine's clients with this delivery's names (graph @nks/nks-dev, nodes
// #14823, #14828): the core's own suite is upstream; here — that the contract (ids, states, parts,
// kinds) comes out of our bridge, that the sibling delivery on the same machine is neither a part nor
// a duplicate, that the words are English and lead to a section and a row SETUP.md has.
// VERSTAK_BRIDGE_PATH=<an older verstak-bridge.mjs> shows the red: it refuses --json.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

import { DOCTOR_CLIENTS } from "../delivery/index.ts";
import { BUILT_BRIDGE, REPO } from "./built.mjs";

const FILE = process.env.VERSTAK_BRIDGE_PATH || BUILT_BRIDGE;
const REFS = join(REPO, "skills", "verstak", "references");
const IDS = [
  "claude-code",
  "codex",
  "opencode",
  "antigravity",
  "bb",
  "pi",
  "dsh",
  "cursor",
  "windsurf",
  "claude-desktop",
];
const COMMANDS = ["claude", "codex", "opencode", "agy", "bb", "pi", "dsh", "cursor", "windsurf"];
const skip = process.platform === "win32" ? "stub programs are shell scripts" : false;
const homes = [];
after(() => homes.forEach((h) => rmSync(h, { recursive: true, force: true })));

const sqlite = (() => {
  try {
    return process.getBuiltinModule("node:sqlite");
  } catch {
    return undefined;
  }
})();

/** A scratch home with stub programs on a PATH of its own; a call to any of them is recorded. */
function machine() {
  const home = mkdtempSync(join(tmpdir(), "verstak-clients-"));
  homes.push(home);
  const bin = join(home, "bin");
  mkdirSync(bin);
  for (const c of COMMANDS) {
    writeFileSync(join(bin, c), `#!/bin/sh\necho "${c}" >> "${join(home, "called.txt")}"\n`);
    chmodSync(join(bin, c), 0o755);
  }
  const put = (path, body) => {
    const file = join(home, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, typeof body === "string" ? body : JSON.stringify(body));
  };
  const entryOf = (product) => ({
    command: "node",
    args: [join(home, `.${product}-bridge`, `${product}-bridge.mjs`)],
  });
  return { home, bin, put, entryOf };
}

function rows(m) {
  const env = { ...process.env };
  for (const k of ["CODEX_HOME", "DSH_HOME", "PI_CODING_AGENT_DIR", "BB_DATA_DIR"]) delete env[k];
  const r = spawnSync(
    process.execPath,
    [FILE, "doctor", "--json", "--auth-dir", join(m.home, "grant")],
    {
      cwd: m.home,
      encoding: "utf8",
      env: {
        ...env,
        HOME: m.home,
        USERPROFILE: m.home,
        PATH: m.bin,
        VERSTAK_DOCTOR_APPS: join(m.home, "Applications"),
        VERSTAK_BRIDGE_NO_UPDATE: "1",
        VERSTAK_BRIDGE_NO_BROWSER: "1",
        VERSTAK_BRIDGE_DAEMON: "0",
      },
    },
  );
  assert.equal(r.status, 0, r.stderr);
  const { schema, clients } = JSON.parse(r.stdout);
  assert.equal(schema, 1);
  assert.deepEqual(
    clients.map((c) => c.id),
    IDS,
  );
  return Object.fromEntries(clients.map((c) => [c.id, c]));
}

const files = (dir) =>
  readdirSync(dir, { recursive: true })
    .map((f) => `${f} ${statSync(join(dir, f)).mtimeMs}`)
    .sort();

/** This delivery laid whole into every client a file can show. */
function connectAll(m) {
  const { put, entryOf, home } = m;
  const entry = entryOf("verstak");
  const script = "skills/verstak/scripts/verstak-bridge.mjs";
  put(".agents/skills/verstak/SKILL.md", "x");
  const claude = ".claude/plugins/cache/verstak-ai/verstak/1";
  put(`${claude}/.mcp.json`, {
    mcpServers: { verstak: { command: "node", args: ["${CLAUDE_PLUGIN_ROOT}/" + script] } },
  });
  put(`${claude}/hooks/hooks.json`, {});
  put(`${claude}/skills/verstak/SKILL.md`, "x");
  put(".claude/plugins/installed_plugins.json", {
    plugins: { "verstak@verstak-ai": [{ scope: "user", installPath: join(home, claude) }] },
  });
  put(".claude/settings.json", { enabledPlugins: { "verstak@verstak-ai": true } });
  const codex = ".codex/plugins/cache/verstak-ai/verstak/1";
  put(".codex/config.toml", '[plugins."verstak@verstak-ai"]\nenabled = true\n');
  put(`${codex}/.codex-plugin/plugin.json`, {
    mcpServers: { verstak: { command: "node", args: [`./${script}`] } },
  });
  put(`${codex}/skills/verstak/SKILL.md`, "x");
  put(".codex/hooks.json", {
    hooks: {
      Stop: [{ hooks: [{ type: "command", command: `node "${entry.args[0]}" codex-hook` }] }],
    },
  });
  put(".config/opencode/plugins/verstak.js", "x");
  put(".gemini/config/mcp_config.json", { mcpServers: { "verstak-bridge": entry } });
  cpSync(join(REFS, "agy-plugin"), join(home, ".gemini/config/plugins/verstak-agy"), {
    recursive: true,
  });
  put(".gemini/config/skills/verstak/SKILL.md", "x");
  put(".pi/agent/settings.json", { packages: ["git:github.com/verstak-ai/skills"] });
  const pi = ".pi/agent/git/github.com/verstak-ai/skills";
  put(`${pi}/extensions/verstak.js`, "x");
  put(`${pi}/skills/verstak/SKILL.md`, "x");
  put(".dsh/profiles/headless/cordis.yml", "[]\n");
  cpSync(join(REFS, "dsh-profile.yml"), join(home, ".dsh/profiles/headless/cordis.patch.yml"));
  put(".dsh/profiles/headless/package.json", {
    dsh: { profile: { bundles: ["@deepseek-ai/dsh-base", "@verstak/dsh-plugin"] } },
  });
  put(".cursor/mcp.json", { mcpServers: { "verstak-bridge": entry } });
  put(".cursor/skills/verstak/SKILL.md", "x");
  put(".codeium/windsurf/mcp_config.json", { mcpServers: { "verstak-bridge": entry } });
  put(".codeium/windsurf/skills/verstak/SKILL.md", "x");
}

function bbBase(m, ids) {
  mkdirSync(join(m.home, ".bb"), { recursive: true });
  const db = new sqlite.DatabaseSync(join(m.home, ".bb", "bb.db"));
  db.exec("CREATE TABLE plugins (id TEXT PRIMARY KEY, root_dir TEXT, enabled INTEGER)");
  const add = db.prepare("INSERT INTO plugins VALUES (?, ?, 1)");
  for (const id of ids) add.run(id, `/bb/${id}`);
  db.close();
}

const judged = IDS.filter((i) => i !== "claude-desktop" && (i !== "bb" || sqlite));

test(
  "the delivery laid whole is connected in every client, with nothing written or called",
  { skip },
  () => {
    const m = machine();
    connectAll(m);
    if (sqlite) bbBase(m, ["verstak"]);
    const before = files(m.home);
    const all = rows(m);
    for (const id of judged) {
      assert.equal(all[id].state, "connected", `${id}: ${JSON.stringify(all[id])}`);
      assert.deepEqual(all[id].missing, [], id);
    }
    assert.deepEqual(files(m.home), before);
    assert.ok(!existsSync(join(m.home, "called.txt")));
  },
);

test("the sibling delivery beside ours is no part and no duplicate", { skip }, () => {
  const m = machine();
  connectAll(m);
  const theirEntry = m.entryOf("sibling");
  const both = { "verstak-bridge": m.entryOf("verstak"), "sibling-bridge": theirEntry };
  for (const f of [
    ".cursor/mcp.json",
    ".codeium/windsurf/mcp_config.json",
    ".gemini/config/mcp_config.json",
  ])
    m.put(f, { mcpServers: both });
  m.put(".claude.json", { mcpServers: { "sibling-bridge": theirEntry } });
  if (sqlite) bbBase(m, ["sibling", "verstak"]);
  const all = rows(m);
  for (const id of judged) assert.equal(all[id].state, "connected", id);

  const alone = machine();
  alone.put(".cursor/mcp.json", { mcpServers: { "sibling-bridge": theirEntry } });
  if (sqlite) bbBase(alone, ["sibling"]);
  const theirs = rows(alone);
  for (const id of sqlite ? ["cursor", "bb"] : ["cursor"]) {
    assert.equal(theirs[id].state, "found", id);
    assert.deepEqual(theirs[id].parts, [], id);
  }
});

test(
  "two bridges of ours in one place are a duplicate, the former BB plugin included",
  { skip },
  () => {
    const m = machine();
    connectAll(m);
    m.put(".claude.json", { mcpServers: { verstak: m.entryOf("verstak") } });
    if (sqlite) bbBase(m, ["verstak", "verstak-wakeup"]);
    const all = rows(m);
    assert.equal(all["claude-code"].state, "duplicate");
    if (sqlite) assert.equal(all.bb.state, "duplicate");
  },
);

test("the words lead to a section, a state and a row that SETUP.md has", () => {
  const setup = readFileSync(join(REPO, "SETUP.md"), "utf8");
  const w = DOCTOR_CLIENTS.en;
  const title = /"([^"]+)"/.exec(w.section("codex"))?.[1];
  const start = setup.indexOf(`### ${title}\n`);
  assert.ok(start > 0, `SETUP.md has no section "${title}"`);
  const section = setup.slice(start, setup.indexOf("\n## ", start));
  for (const id of IDS) {
    assert.ok(w.section(id).endsWith(id));
    assert.match(section, new RegExp(`^\\| [^|]*\`${id}\``, "m"), id);
  }
  for (const s of ["absent", "found", "partial", "connected", "duplicate", "unread"]) {
    assert.ok(w.state(s), s);
    assert.match(section, new RegExp(`^\\| \`${s}\``, "m"), s);
  }
});
