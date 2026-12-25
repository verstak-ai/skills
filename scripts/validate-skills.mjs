#!/usr/bin/env node
// Validate the format contract of every skill in skills/<name>/SKILL.md.
//
// Why this exists: a SKILL.md frontmatter that is malformed YAML (e.g. an
// unescaped " inside a double-quoted description) installs silently and
// degrades every agent that loads it — there is no crash, only drift. This
// script is the loud gate the repo otherwise lacks. Run via `make validate`
// or in CI (.github/workflows/ci.yml).
//
// Self-contained: pure Node, no dependencies, no node_modules, no lockfile —
// matching the repo's "prose, no deps" nature. It deliberately does NOT pull a
// full YAML parser; instead it enforces the *narrow* frontmatter contract these
// skills actually use (two flat, single-line keys), which both catches malformed
// YAML and keeps the frontmatter simple.

import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skillsDir = join(root, "skills");
const ALLOWED_KEYS = new Set(["name", "description", "slash"]);
const REQUIRED_KEYS = ["name", "description"];

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const warnings = [];
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

// Validate a single-line YAML flow scalar (the part after "key: ").
// Returns null if ok, or an error string. This is where the unescaped-quote
// bug is caught: a double-quoted scalar must close at end-of-line, with nothing
// after the closing quote.
function scalarError(value) {
  if (value.length === 0) return "empty value";
  const q = value[0];
  if (q !== '"' && q !== "'") return null; // plain scalar — accepted as-is

  for (let i = 1; i < value.length; i++) {
    const ch = value[i];
    if (q === '"' && ch === "\\") {
      i++; // escaped char — skip it
      continue;
    }
    if (ch === q) {
      // single-quoted YAML escapes a quote by doubling it ('')
      if (q === "'" && value[i + 1] === "'") {
        i++;
        continue;
      }
      const rest = value.slice(i + 1).trim();
      if (rest !== "" && !rest.startsWith("#")) {
        return `unexpected content after closing ${q}: ${JSON.stringify(
          rest.slice(0, 50),
        )} — likely an unescaped ${q} inside the value`;
      }
      return null; // properly closed
    }
  }
  return `unterminated ${q === '"' ? "double" : "single"}-quoted value`;
}

function validateSkill(name, base = "skills") {
  const where = `${base}/${name}/SKILL.md`;
  const path = join(root, base, name, "SKILL.md");
  if (!existsSync(path)) {
    fail(where, "missing SKILL.md");
    return;
  }
  const text = readFileSync(path, "utf8");
  const lines = text.split("\n");

  if (lines[0] !== "---") {
    fail(where, "must start with a `---` frontmatter delimiter on line 1");
    return;
  }
  const closeIdx = lines.indexOf("---", 1);
  if (closeIdx === -1) {
    fail(where, "frontmatter is not closed with a second `---`");
    return;
  }

  const fm = lines.slice(1, closeIdx);
  const seen = new Set();
  for (let i = 0; i < fm.length; i++) {
    const line = fm[i];
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    if (/^\s/.test(line)) {
      fail(
        where,
        `frontmatter line ${i + 2} is indented — only flat, single-line keys are allowed: ${JSON.stringify(line)}`,
      );
      continue;
    }
    const m = line.match(/^([A-Za-z][\w-]*):(?:\s+(.*))?$/);
    if (!m) {
      fail(
        where,
        `frontmatter line ${i + 2} is not a \`key: value\` pair: ${JSON.stringify(line)}`,
      );
      continue;
    }
    const key = m[1];
    const value = (m[2] ?? "").trimEnd();
    if (!ALLOWED_KEYS.has(key)) {
      fail(
        where,
        `unexpected frontmatter key \`${key}\` (allowed: ${[...ALLOWED_KEYS].join(", ")})`,
      );
      continue;
    }
    if (seen.has(key)) fail(where, `duplicate frontmatter key \`${key}\``);
    seen.add(key);

    const err = scalarError(value);
    if (err) {
      fail(where, `\`${key}\` — ${err}`);
      continue;
    }

    if (key === "name") {
      const unquoted = value.replace(/^["']|["']$/g, "");
      if (!/^[a-z][a-z0-9-]*$/.test(unquoted)) {
        fail(
          where,
          `\`name\` must be kebab-case (^[a-z][a-z0-9-]*$), got ${JSON.stringify(unquoted)}`,
        );
      } else if (unquoted !== name) {
        fail(
          where,
          `\`name\` (${JSON.stringify(unquoted)}) must match the directory name (${JSON.stringify(name)})`,
        );
      }
    }
    if (key === "slash") {
      // OpenCode decodes frontmatter `slash` as a boolean; a quoted "true"
      // arrives as a string and fails the decode, taking the skill with it.
      if (value !== "true" && value !== "false") {
        fail(
          where,
          `\`slash\` must be a plain \`true\` or \`false\`, got ${JSON.stringify(value)}`,
        );
      }
    }
    if (key === "description") {
      if (!value.startsWith('"') || !value.endsWith('"')) {
        fail(where, "`description` must be double-quoted");
      }
      const unquoted = value
        .replace(/^"([\s\S]*)"$/, "$1")
        .replace(/^'([\s\S]*)'$/, "$1");
      if (unquoted.trim().length === 0)
        fail(where, "`description` must be non-empty");
      // The agentskills spec caps description at 1024 — "characters" per the
      // docs, but byte-counting implementations (OpenCode) truncate or reject
      // at 1024 UTF-8 BYTES. Gate on the RENDERED value's bytes (what a YAML parser
      // hands the harness); warn from 900 so there is headroom before the
      // cliff instead of a surprise at it.
      let rendered = unquoted;
      if (value[0] === '"') rendered = unquoted.replace(/\\(["\\])/g, "$1");
      else if (value[0] === "'") rendered = unquoted.replace(/''/g, "'");
      const bytes = Buffer.byteLength(rendered, "utf8");
      if (bytes > 1024) {
        fail(
          where,
          `\`description\` is ${bytes} UTF-8 bytes — over the 1024-byte cliff (byte-counting harnesses truncate or reject it)`,
        );
      } else if (bytes > 900) {
        warn(
          where,
          `\`description\` is ${bytes} UTF-8 bytes — inside the 1024-byte cliff's blast radius; keep ≤900 for headroom`,
        );
      }
      // The claude.ai plugin loader refuses a description with XML-tag-shaped
      // content ("SKILL.md description cannot contain XML tags") — and the
      // refusal takes down the whole plugin install, not just the one skill.
      // Its exact matcher is unknown (behaviour over prose), and no
      // description needs angle brackets, so ban them outright: write
      // placeholders as @handle/slug, not @<handle>/slug.
      if (/[<>]/.test(rendered)) {
        fail(
          where,
          "`description` contains `<` or `>` — the claude.ai plugin loader rejects XML-tag-shaped descriptions and the whole plugin install fails with it; write placeholders without angle brackets (@handle/slug, not @<handle>/slug)",
        );
      }
    }
  }

  for (const k of REQUIRED_KEYS) {
    if (!seen.has(k)) fail(where, `missing required frontmatter key \`${k}\``);
  }
}

// 1. Validate every skill directory.
const skillNames = readdirSync(skillsDir).filter((n) =>
  statSync(join(skillsDir, n)).isDirectory(),
);
if (skillNames.length === 0) fail("skills/", "no skill directories found");
for (const name of skillNames.sort()) validateSkill(name);

// 1b. Conversation-home contract: the verstak.ai home reads a flat catalogue
//     from home/ (SKILLS_SUBDIR=home), loads these skills by name, reads each
//     description as a single line, and lifts the assistant's `## Map` section
//     into its own prompt under a fixed budget. A missing skill, a second Map
//     heading or an overgrown Map fails silently there. home/ is generated from
//     skills/verstak/ by scripts/build-home.mjs — the door, every method but
//     product-roadmap, and the references and templates they point to;
//     check-bundles holds the sync.
const HOME_SKILLS = [
  "direct",
  "direct-architect",
  "direct-design",
  "direct-integrity",
  "direct-assembly",
  "direct-inquiry",
  "direct-weaving",
  "direct-reconcile",
  "direct-foreman",
  "direct-autonomous",
  "direct-rules",
  "direct-feedback",
  "direct-intake",
  "direct-reality-audit",
  "direct-verifier",
  "direct-minding",

  "architect",
  "assembly",
  "assistant",
  "autonomous",
  "code-work",
  "collab",
  "collaborate",
  "collaborate-channel",
  "collaborate-delegation",
  "design",
  "door-menu",
  "door-phrasebook",
  "door-cases",
  "door-repo-setup",
  "door-start",
  "entry",
  "establish-mcp",
  "establish-mcp-harness-surfaces",
  "establish-mcp-hooks",
  "establish-mcp-orca",
  "feedback",
  "foreman",
  "forgetting",
  "help",
  "inquiry",
  "intake",
  "integrity",
  "lead",
  "minding",
  "minding-intake-target",
  "minding-launcher",
  "onboarding",
  "oracle",
  "reality-audit",
  "reconcile",
  "rules",
  "verstak",
  "verifier",
  "weaving",
  "work",
  "writing",
  "writing-batch",
  "writing-given-as",
  "writing-modes",
];
const MAP_BUDGET = 1500;
const homeDir = join(root, "home");
const homeNames = existsSync(homeDir)
  ? readdirSync(homeDir)
      .filter((n) => statSync(join(homeDir, n)).isDirectory())
      .sort()
  : [];
for (const name of homeNames)
  if (!HOME_SKILLS.includes(name)) {
    fail(`home/${name}`, "not part of the conversation home's catalogue");
  }
for (const name of HOME_SKILLS) {
  const where = `home/${name}/SKILL.md`;
  const path = join(homeDir, name, "SKILL.md");
  if (!existsSync(path)) {
    fail(where, "missing — the conversation home loads this skill by name");
    continue;
  }
  validateSkill(name, "home");
  const lines = readFileSync(path, "utf8").split("\n");
  const closeIdx = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
  const descLines = lines
    .slice(1, closeIdx)
    .filter((l) => l.startsWith("description:"));
  if (
    descLines.length !== 1 ||
    !/^description:\s+"[\s\S]*"\s*$/.test(descLines[0])
  ) {
    fail(
      where,
      "the conversation home needs exactly one single-line, double-quoted `description`",
    );
  }
}
{
  const where = "home/assistant/SKILL.md";
  const path = join(homeDir, "assistant", "SKILL.md");
  if (existsSync(path)) {
    const lines = readFileSync(path, "utf8").split("\n");
    const heads = lines.flatMap((l, i) => (/^## Map\s*$/.test(l) ? [i] : []));
    if (heads.length !== 1) {
      fail(
        where,
        `the conversation home needs exactly one \`## Map\` heading, found ${heads.length}`,
      );
    } else {
      // Unicode code points from the heading line inclusive up to the next
      // line starting with "## ", trailing blank lines counted.
      let end = lines.findIndex((l, i) => i > heads[0] && l.startsWith("## "));
      if (end === -1) end = lines.length;
      const section = lines.slice(heads[0], end).join("\n"); // the home: split and join by \n, the next heading's line excluded
      const length = [...section].length;
      if (length > MAP_BUDGET) {
        fail(
          where,
          `\`## Map\` is ${length} code points — over the conversation home's ${MAP_BUDGET} budget`,
        );
      }
    }
  }
}

// 2. Component-list guard: the skill set ships by plugin auto-discovery from
//    skills/ — the tree is the single source of truth. A `skills` (or any
//    component) list in a manifest re-introduces a second copy of that truth:
//    it drifts (a forgotten entry or typo'd path breaks install for every
//    plugin user) and, next to plugin.json, is exactly the "conflicting
//    manifests" plugin error. Fail loudly if a list creeps back in. The guard
//    holds the Claude manifests only: Codex's .codex-plugin/plugin.json names
//    the bridge inline in `mcpServers`, because .mcp.json at the root is the
//    Claude Code record, whose ${CLAUDE_PLUGIN_ROOT} Codex does not resolve.
const COMPONENT_KEYS = ["skills", "commands", "agents", "hooks", "mcpServers"];
const manifestPath = join(root, ".claude-plugin", "marketplace.json");
try {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  for (const plugin of manifest.plugins ?? []) {
    for (const key of COMPONENT_KEYS) {
      if (key in plugin) {
        fail(
          "marketplace.json",
          `plugin \`${plugin.name}\` carries a \`${key}\` list — components ship by auto-discovery from skills/; remove it (a second copy of the truth drifts)`,
        );
      }
    }
  }
} catch (e) {
  fail(".claude-plugin/marketplace.json", `could not read/parse: ${e.message}`);
}

// 3. Version contract: .claude-plugin/plugin.json is Claude Code's
//    highest-precedence version source — an install refreshes only when this
//    string changes. It must be valid semver, and mirrored in both marketplace
//    copies — `metadata.version` and the plugin entry's own `version` (what a
//    marketplace listing shows before install) — so there is one "verstak
//    version". release-please writes all three from the same release; this gate
//    fails loudly if they ever diverge.
const pluginPath = join(root, ".claude-plugin", "plugin.json");
try {
  const plugin = JSON.parse(readFileSync(pluginPath, "utf8"));
  if (!/^\d+\.\d+\.\d+$/.test(plugin.version ?? "")) {
    fail(
      "plugin.json",
      `\`version\` must be semver X.Y.Z, got ${JSON.stringify(plugin.version)}`,
    );
  }
  for (const key of COMPONENT_KEYS) {
    if (key in plugin) {
      fail(
        "plugin.json",
        `carries a \`${key}\` list — components ship by auto-discovery from skills/; keep plugin.json metadata-only`,
      );
    }
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (!(manifest.plugins ?? []).some((p) => p.name === plugin.name)) {
    fail(
      "plugin.json",
      `\`name\` (${JSON.stringify(plugin.name)}) matches no plugin in marketplace.json`,
    );
  }
  for (const p of manifest.plugins ?? []) {
    if (p.name !== plugin.name) continue;
    if (p.version !== plugin.version) {
      fail(
        "marketplace.json",
        `plugin \`${p.name}\` has \`version\` ${JSON.stringify(p.version)} — must mirror plugin.json (${plugin.version}); release-please writes both`,
      );
    }
  }
  if (manifest.metadata?.version !== plugin.version) {
    fail(
      "marketplace.json",
      `metadata.version (${JSON.stringify(manifest.metadata?.version)}) must mirror plugin.json (${plugin.version})`,
    );
  }
  // The Codex manifest is a fourth copy of the same number and drifts the same
  // silent way: Codex reads only .codex-plugin/plugin.json, so a stale value
  // there shows every Codex consumer an old release while the other channels
  // move. release-please writes it from the same release (extra-files); this
  // gate makes that wiring impossible to forget. An absent file is fine — the
  // Codex delivery is optional.
  const codexPath = join(root, ".codex-plugin", "plugin.json");
  if (existsSync(codexPath)) {
    try {
      const codex = JSON.parse(readFileSync(codexPath, "utf8"));
      if (codex.version !== plugin.version) {
        fail(
          ".codex-plugin/plugin.json",
          `\`version\` ${JSON.stringify(codex.version)} must mirror .claude-plugin/plugin.json (${plugin.version}); release-please writes both`,
        );
      }
    } catch (e) {
      fail(".codex-plugin/plugin.json", `could not read/parse: ${e.message}`);
    }
  }
} catch (e) {
  fail(".claude-plugin/plugin.json", `could not read/parse: ${e.message}`);
}

// 4. One path to the graph — the bridge: every shipped MCP record, in .mcp.json
//    and in the Codex manifest, is `node …/skills/verstak/scripts/verstak-bridge.mjs`;
//    no url record and no other process (mcp-remote and the like). A record
//    that reaches the server past the bridge writes without a seat, and the
//    record's authorship is lost in silence. `mcpServers` must be an object of
//    records: a string there is a path to another file this check never reads.
for (const label of [".mcp.json", ".codex-plugin/plugin.json"]) {
  if (!existsSync(join(root, label))) continue;
  try {
    const servers = JSON.parse(
      readFileSync(join(root, label), "utf8"),
    ).mcpServers;
    if (!servers || typeof servers !== "object" || Array.isArray(servers)) {
      fail(
        label,
        `\`mcpServers\` must be an object of records naming the stdio bridge, got ${JSON.stringify(servers)}`,
      );
      continue;
    }
    for (const [name, rec] of Object.entries(servers)) {
      const bridge =
        rec?.command === "node" &&
        Array.isArray(rec.args) &&
        rec.args.length === 1 &&
        /(^|\/)skills\/verstak\/scripts\/verstak-bridge\.mjs$/.test(
          rec.args[0],
        );
      if (rec?.url || (rec?.type && rec.type !== "stdio") || !bridge) {
        fail(
          label,
          `record \`${name}\` is not the stdio bridge — the delivery reaches the graph only through skills/verstak/scripts/verstak-bridge.mjs, never by a url record`,
        );
      }
    }
  } catch (e) {
    fail(label, `could not read/parse the shipped MCP records: ${e.message}`);
  }
}

// Manifest lists must match the tree. Hand-edited inventories beside automation
// drift silently (witnessed: the AGENTS.md structure line knew 16 skills while
// the tree held 18) — so the lists are linted against readdir, not trusted.
try {
  const agents = readFileSync(join(root, "docs/STRUCTURE.md"), "utf8");
  const m = /one skill \(([^)]*)\)/.exec(agents);
  if (!m) {
    fail("docs/STRUCTURE.md", 'inventory line not found ("one skill (…)")');
  } else {
    const listed = new Set([...m[1].matchAll(/`([a-z-]+)`/g)].map((x) => x[1]));
    const onDisk = new Set(skillNames);
    for (const name of onDisk)
      if (!listed.has(name)) {
        fail(
          "docs/STRUCTURE.md",
          `skill \`${name}\` exists in skills/ but is missing from the inventory line`,
        );
      }
    for (const name of listed)
      if (!onDisk.has(name)) {
        fail(
          "docs/STRUCTURE.md",
          `inventory line names \`${name}\` but skills/${name}/ does not exist`,
        );
      }
  }
} catch (e) {
  fail("docs/STRUCTURE.md", `could not read: ${e.message}`);
}
try {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const rows = new Set(
    [...readme.matchAll(/^\| \*\*([a-z-]+)\*\* \|/gm)].map((x) => x[1]),
  );
  for (const name of skillNames)
    if (!rows.has(name)) {
      fail("README.md", `skill \`${name}\` has no row in the skill table`);
    }
  for (const name of rows)
    if (!skillNames.includes(name)) {
      fail(
        "README.md",
        `table row \`${name}\` matches no directory in skills/`,
      );
    }
} catch (e) {
  fail("README.md", `could not read: ${e.message}`);
}

// The door is the only skill; methods, references and templates are plain Markdown.
if (skillNames.length !== 1 || skillNames[0] !== "verstak") {
  fail("skills/", "only the verstak skill directory may ship");
}
const contentFiles = [];
function walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.isFile()) contentFiles.push(path.slice(root.length + 1));
  }
}
walk(join(skillsDir, "verstak"));
const methodsDir = join(skillsDir, "verstak/methods");
if (!existsSync(methodsDir))
  fail("skills/verstak/methods", "missing methods directory");
const methodNames = (existsSync(methodsDir) ? readdirSync(methodsDir) : [])
  .filter((name) => name.endsWith(".md"))
  .map((name) => name.slice(0, -3))
  .sort();
const doorPath = join(skillsDir, "verstak/SKILL.md");
const door = existsSync(doorPath) ? readFileSync(doorPath, "utf8") : "";
// The committed JS outputs under skills/verstak/scripts/ are a release build, written only by the
// release job: a pointer renamed in the corpus reaches them at the next release. Their pointers
// are checked at the source instead — the delivery layer they are built from (js/delivery).
const deliverySources = [];
(function walkDelivery(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walkDelivery(path);
    else if (/\.(?:ts|mjs)$/.test(entry.name))
      deliverySources.push(path.slice(root.length + 1));
  }
})(join(root, "js", "delivery"));
for (const file of [
  ...contentFiles.filter((f) => !f.startsWith("skills/verstak/scripts/")),
  ...deliverySources,
]) {
  const text = readFileSync(join(root, file), "utf8");
  if (
    /^skills\/verstak\/(methods|references)\//.test(file) &&
    /^\uFEFF?---\s*\r?\n/.test(text)
  ) {
    fail(`${file}:1`, "must not have frontmatter");
  }
  for (const match of text.matchAll(
    /(?<![\w/.-])(?:methods|references|templates)\/[a-z][a-z0-9-]*\.(?:md|html)\b/g,
  )) {
    if (!existsSync(join(skillsDir, "verstak", match[0]))) {
      fail(
        `${file}:${text.slice(0, match.index).split("\n").length}`,
        `missing ${match[0]}`,
      );
    }
  }
}
for (const name of methodNames) {
  // The door names methods in bold (**name**) once it has said that a bold name means methods/<name>.md.
  if (!door.includes(`methods/${name}.md`) && !door.includes(`**${name}**`)) {
    fail(
      "skills/verstak/SKILL.md:1",
      `must route to ${name} (methods/${name}.md or **${name}**)`,
    );
  }
}
for (const file of ["README.md"]) {
  const text = readFileSync(join(root, file), "utf8");
  const inventory = /## Methods\n([\s\S]*?)(?=\n## |$)/.exec(text)?.[1];
  if (!inventory) {
    fail(file, "missing methods inventory");
    continue;
  }
  const listed = new Set(
    [...inventory.matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]),
  );
  for (const name of methodNames)
    if (!listed.has(name)) fail(file, `method ${name} missing from inventory`);
  for (const name of listed)
    if (!methodNames.includes(name))
      fail(file, `method ${name} has no methods file`);
}

// This repository's own cover also carries the sibling delivery's block beside ours, so that
// delivery's orchestrator raises this repo's role here (owner's word, graph @nks/nks-dev, case
// №5257): its root key and the indented lines under it, inside the front matter of the cover
// file only, are exempt from the retired-name rule; nowhere else.
function parallelCoverLines(file, text) {
  const exempt = new Set();
  if (file !== "AGENTS.md" && file !== "CLAUDE.md") return exempt;
  const lines = text.split("\n");
  if (lines[0] !== "---") return exempt;
  let inBlock = false;
  for (let i = 1; i < lines.length && lines[i] !== "---"; i++) {
    if (/^\S/.test(lines[i]))
      inBlock = new RegExp("^is" + "kron:\\s*$").test(lines[i]);
    if (inBlock) exempt.add(i);
  }
  return exempt;
}

// Inspect working-tree contents of text (tracked, or new and not ignored), not
// history or binary bundles, so the local gate sees work before it is staged.
const ls = (args) =>
  execFileSync("git", ["ls-files", "-z", ...args], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean);
for (const file of new Set([
  ...ls([]),
  ...ls(["--others", "--exclude-standard"]),
  ...contentFiles,
])) {
  if (file === "CHANGELOG.md" || !existsSync(join(root, file))) continue;
  if (statSync(join(root, file)).isDirectory()) continue;
  const buffer = readFileSync(join(root, file));
  if (buffer.includes(0)) continue;
  const text = buffer.toString("utf8");
  if (text.includes("\uFFFD")) continue;
  const parallel = parallelCoverLines(file, text);
  for (const [index, line] of text.split("\n").entries()) {
    if (/\p{Script=Cyrillic}/u.test(line))
      fail(`${file}:${index + 1}`, "Cyrillic is not allowed");
    if (new RegExp("is" + "kron", "i").test(line) && !parallel.has(index))
      fail(`${file}:${index + 1}`, "retired delivery name is not allowed");
  }
}

// 5. A skill reaches the model whole (graph @nks/nks-dev, node #7597). OpenCode 2.0.28 cuts the
//    output of the skill tool, as of any tool, by whole lines: at most 2000 lines and 51 200 UTF-8
//    bytes for the whole text (the `tool_output` defaults in the client binary); the tail never
//    reaches the model. The skill tool's output is the client's wrapper around the body without
//    frontmatter, the base directory and up to ten of the skill's files (the same shape the
//    sibling delivery's gate holds). The directory is taken long — a reserve for the install path.
//    The door sends methods, references and templates through the read tool under the same cut:
//    each line with a line-number prefix, plus a reserve for the wrapper. No exceptions: an
//    overgrown file is recomposed — mechanics verbatim into references/ with a mandatory pointer
//    in place, the core in the body. The read tool also cuts each single line at 2000 characters
//    (OpenCode marks it "line truncated to 2000 chars"; Claude Code's Read documents the same), so
//    every line of the door, methods, references and templates is held to 2000 characters, not
//    bytes; an overlong line is split into paragraphs at sentence boundaries, words unchanged.
const CLIENT_OUTPUT_MAX = { lines: 2000, bytes: 51200 };
const CLIENT_LINE_MAX_CHARS = 2000;
const overLine = (where, file) =>
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      const chars = [...line].length;
      if (chars > CLIENT_LINE_MAX_CHARS)
        fail(
          `${where}:${i + 1}`,
          `the line is ${chars} characters: over the read tool's per-line cut (${CLIENT_LINE_MAX_CHARS}) — the tail will not reach the model; split it at sentence boundaries`,
        );
    });
const READ_WRAPPER_RESERVE = { lines: 10, bytes: 1024 };
function clientSkillOutput(name) {
  const dir = `/Users/${"x".repeat(32)}/.config/opencode/skills/${name}`;
  const text = readFileSync(join(skillsDir, name, "SKILL.md"), "utf8");
  const fm = /^---\n[\s\S]*?\n---\n/.exec(text);
  const body = text.slice(fm ? fm[0].length : 0).trim();
  const files = [];
  const walk = (d, rel) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(d, e.name), `${rel}${e.name}/`);
      else if (`${rel}${e.name}` !== "SKILL.md")
        files.push(`${dir}/${rel}${e.name}`);
    }
  };
  walk(join(skillsDir, name), "");
  return [
    `<skill_content name="${name}">`,
    `# Skill: ${name}`,
    "",
    body,
    "",
    `Base directory for this skill: ${dir}`,
    "Relative paths in this skill (e.g., scripts/, reference/) are relative to this base directory.",
    "Note: file list is sampled.",
    "",
    "<skill_files>",
    ...files
      .sort()
      .slice(0, 10)
      .map((f) => `<file>${f}</file>`),
    "</skill_files>",
    "</skill_content>",
  ].join("\n");
}
function clientReadSize(file) {
  const lines = readFileSync(file, "utf8").split("\n");
  const bytes = lines.reduce(
    (sum, line, i) => sum + Buffer.byteLength(`${i + 1}: ${line}\n`, "utf8"),
    0,
  );
  return {
    lines: lines.length + READ_WRAPPER_RESERVE.lines,
    bytes: bytes + READ_WRAPPER_RESERVE.bytes,
  };
}
const overClient = (where, tool, { lines, bytes }) => {
  if (lines > CLIENT_OUTPUT_MAX.lines || bytes > CLIENT_OUTPUT_MAX.bytes)
    fail(
      where,
      `the ${tool} tool's output is ${bytes} bytes, ${lines} lines: over the client's limit (${CLIENT_OUTPUT_MAX.bytes} bytes, ${CLIENT_OUTPUT_MAX.lines} lines) — the tail will not reach the model; recompose without cutting meaning (#7597)`,
    );
  if (process.env.SKILL_OUTPUT_SIZES)
    console.log(`${where}\t${tool}\t${bytes}\t${lines}`);
};
for (const name of skillNames) {
  const out = clientSkillOutput(name);
  overClient(`skills/${name}/SKILL.md`, "skill", {
    lines: out.split("\n").length,
    bytes: Buffer.byteLength(out, "utf8"),
  });
  overLine(`skills/${name}/SKILL.md`, join(skillsDir, name, "SKILL.md"));
  for (const sub of ["methods", "references", "templates"]) {
    const d = join(skillsDir, name, sub);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d)
      .filter((n) => n.endsWith(".md"))
      .sort()) {
      overClient(
        `skills/${name}/${sub}/${f}`,
        "read",
        clientReadSize(join(d, f)),
      );
      overLine(`skills/${name}/${sub}/${f}`, join(d, f));
    }
  }
}

// Report.
if (warnings.length > 0) {
  console.warn(
    `⚠ ${warnings.length} warning${warnings.length === 1 ? "" : "s"} (non-fatal):`,
  );
  for (const w of warnings) console.warn(`  • ${w}`);
  console.warn("");
}
if (errors.length > 0) {
  console.error(
    `✗ skill validation failed (${errors.length} problem${errors.length === 1 ? "" : "s"}):\n`,
  );
  for (const e of errors) console.error(`  • ${e}`);
  console.error("");
  process.exit(1);
}
console.log(
  `✓ ${skillNames.length} skills valid: ${skillNames.sort().join(", ")}; home: ${HOME_SKILLS.join(", ")}`,
);
