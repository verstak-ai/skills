// `prepare`: attach any workspace folder (git with origin, git without origin, non-git folder,
// or subfolder under an attached parent -> subholon) via COVER.bindingFile or home registry, without
// touching AGENTS.md, CLAUDE.md, REALITY.md, or repo-local harness settings (graph @nks/nks-dev,
// nodes #12877, #12884, #12885). Also toggles per-folder or global onboarding invite opt-out.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { readArgs, setConfig } from "../bridge/config.ts";
import { asWriter } from "../bridge/homewriter.ts";
import {
  COVER,
  COVER_MIGRATE,
  envName,
  LANGS,
  PREPARE,
  type PrepareLeft,
  type PrepareWords,
  TOOL_PREFIX,
} from "../delivery/index.ts";
import { bindingDataToMap } from "../shared/binding.ts";
import { coverBlock, ritualsOf } from "../shared/coverblock.ts";
import { repoAgentsBudgetWarning, repoContractWarning } from "../shared/covercontract.ts";
import { consumeCoverMigrationNotice, setOnboardMuted } from "../shared/folderreg.ts";
import { setLang, words } from "../shared/lang.ts";
import {
  deriveFolderTitle,
  detectExistingMode,
  inspectGeometry,
  isExistingDir,
  mergeBinding,
  persistBinding,
  type PrepareMode,
} from "./preparefiles.ts";
import { type Derived, fromGraph, prepareSession } from "./preparegraph.ts";
import { type Outcome } from "./preparehooks.ts";
import {
  cleanLegacyClaudeHooks,
  cleanOpencodeRituals,
  foreignCoverRefusal,
} from "./preparelegacy.ts";
import { projectHomeRoles } from "./prepareroles.ts";

const FORMS: Record<string, RegExp> = {
  "--dir": /./,
  "--graph": /^(?:r\d+|@[\w.-]+\/[\w.-]*\w)$/,
  "--holon": /^\d+$/,
  "--agent-role": /^\d+$/,
  "--mode": /^(?:repo|stealth|registry)$/,
  "--name": /./,
  "--contract": /^\d+$/,
  "--stamp": /^\d{4}-\d{2}-\d{2}$/,
  "--case": /^\d+$/,
  "--lang": new RegExp(`^(${LANGS.join("|")})$`),
};

type Args = {
  json: boolean;
  help: boolean;
  ensure: boolean;
  roles: boolean;
  mute: "mute" | "unmute" | null;
  global: boolean;
  exclude: boolean;
  flags: Record<string, string>;
};

function parse(argv: string[]): Args | { bad: string } {
  const a: Args = {
    json: false,
    help: false,
    ensure: false,
    roles: false,
    mute: null,
    global: false,
    exclude: false,
    flags: {},
  };
  for (let i = 0; i < argv.length; i++) {
    const f = argv[i] as string;
    if (f === "--json") a.json = true;
    else if (f === "--help" || f === "-h") a.help = true;
    else if (f === "--ensure") a.ensure = true;
    else if (f === "--roles") a.roles = true;
    else if (f === "--mute-onboard") a.mute = "mute";
    else if (f === "--unmute-onboard") a.mute = "unmute";
    else if (f === "--global") a.global = true;
    else if (f === "--exclude" || f === "--stealth") a.exclude = true;
    else {
      const v = argv[++i] ?? "";
      if (!FORMS[f]?.test(v)) return { bad: f };
      a.flags[f] = v;
    }
  }
  return a;
}

function say(json: boolean, code: number, body: Record<string, unknown>): void {
  const W = words(PREPARE);
  if (json) process.stdout.write(`${JSON.stringify(body)}\n`);
  else if (typeof body.refused === "string") process.stderr.write(`${body.refused}\n`);
  else {
    const left = (body.left ?? []) as { item: string; why: string }[];
    const lines = [
      ...((body.warnings ?? []) as string[]),
      ...((body.done ?? []) as string[]).map((x) => `+ ${W.head("done")}: ${x}`),
      ...((body.kept ?? []) as string[]).map((x) => `= ${W.head("kept")}: ${x}`),
      ...left.map((x) => `- ${W.head("left")}: ${x.item} — ${x.why}`),
    ];
    process.stdout.write(`${lines.join("\n")}\n`);
  }
  process.exitCode = code;
}

function heavyAgents(root: string, W: PrepareWords): { item: string; why: string }[] {
  try {
    const text = readFileSync(join(root, COVER.file), "utf8");
    const bytes = Buffer.byteLength(text);
    const prefix = TOOL_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const names = [...new Set(text.match(new RegExp(`\\b${prefix}[a-z][a-z0-9_]*\\b`, "g")) ?? [])];
    const stamp = Object.values(COVER.forms).some((form) => form.contractStamp.test(text));
    if (stamp || (bytes > 20 * 1024 && names.length >= 3))
      return [{ item: COVER.file, why: W.heavyAgents(bytes, names, stamp) }];
  } catch {}
  return [];
}

export async function runPrepare(argv: string[]): Promise<void> {
  try {
    setConfig(readArgs([]));
  } catch {}
  const lang = argv.indexOf("--lang");
  setLang(lang >= 0 ? argv[lang + 1] : undefined);
  let W = words(PREPARE);
  const json = argv.includes("--json");
  const a = parse(argv);
  if ("bad" in a) {
    const i = argv.indexOf(a.bad);
    return say(json, 2, { refused: `${W.badArg(a.bad, argv[i + 1] ?? "")}\n${W.usage()}` });
  }
  if (a.help) return void process.stdout.write(W.usage());
  const f = a.flags;
  const dir = f["--dir"] ?? process.cwd();
  if (!isExistingDir(dir)) return say(json, 1, { refused: W.notRepo(dir) });

  if (a.mute) {
    const muted = a.mute === "mute";
    setOnboardMuted(a.global ? null : dir, muted);
    return say(json, 0, {
      dir,
      muted,
      global: a.global,
      done: [muted ? "onboard.muted" : "onboard.unmuted"],
      kept: [],
      left: [],
    });
  }

  const foreign = foreignCoverRefusal(dir);
  if (foreign) return say(json, 1, { refused: foreign });

  const geom = inspectGeometry(dir);
  const rootOrDir = geom.gitTop ?? geom.dir;
  const warning = repoContractWarning(rootOrDir);
  if (
    warning &&
    !a.ensure &&
    !f["--graph"] &&
    !f["--contract"] &&
    !existsSync(join(rootOrDir, COVER.bindingFile))
  ) {
    const out: Outcome = { done: [], kept: [COVER.file], left: [] };
    let legacyBlock: Map<string, string> | null = null;
    try {
      legacyBlock = coverBlock(readFileSync(join(rootOrDir, COVER.file), "utf8"), COVER.root);
    } catch {}
    const legacyCover = Object.fromEntries(legacyBlock ?? []);
    cleanLegacyClaudeHooks(rootOrDir, ritualsOf(legacyBlock ?? new Map()).on, out, false);
    cleanOpencodeRituals(rootOrDir, out, false);
    const listed = (ks?: string[]) => ks?.map((k) => `'${k}'`).join(", ");
    const left: { item: string; why: string }[] = out.left.map((item: PrepareLeft) => ({
      item,
      why: out.named?.[item]
        ? W.unread(item, out.named[item])
        : W.left(item, listed(item === "cover.rituals" ? out.rituals : out.repeated)),
    }));
    left.push(...heavyAgents(rootOrDir, W));
    const earlyBudgetWarn = repoAgentsBudgetWarning(geom.dir, undefined, rootOrDir);
    return say(json, left.length ? 3 : 0, {
      repo: rootOrDir,
      dir: geom.dir,
      warnings: [warning, ...(earlyBudgetWarn ? [earlyBudgetWarn] : [])],
      cover: legacyCover,
      done: out.done,
      kept: out.kept,
      left,
    });
  }
  const allowUnsupported = a.ensure || !!f["--graph"] || !!f["--contract"];
  const mode: PrepareMode =
    (f["--mode"] as PrepareMode | undefined) ?? (a.exclude ? "stealth" : detectExistingMode(geom));
  const initial = mergeBinding(
    geom.dir,
    {
      graph: f["--graph"] ?? geom.parentGraph,
      ...(geom.repository ? { repository: geom.repository } : {}),
      ...(geom.subpath ? { subpath: geom.subpath } : {}),
      holon: f["--holon"],
      agent_role: f["--agent-role"],
    },
    mode,
    allowUnsupported,
  );

  const needLookup =
    !!initial.graph &&
    (!initial.holon || !initial.agent_role) &&
    (!!geom.repository || !!geom.subpath || a.ensure);
  const session = needLookup ? await prepareSession() : undefined;
  const out: Outcome = { done: [], kept: [], left: [] };
  let derived: Derived = {};
  let finalData: typeof initial;
  try {
    if (session)
      derived = await fromGraph(session, {
        graph: String(initial.graph),
        repository: geom.repository,
        subpath: geom.subpath,
        holon: initial.holon,
        parentHolon: geom.parentHolon,
        parentRole: geom.parentRole,
        ensure: a.ensure,
        title: f["--name"] ?? deriveFolderTitle(geom.dir),
      });
    setLang(lang >= 0 ? argv[lang + 1] : undefined);
    W = words(PREPARE);

    finalData = mergeBinding(
      geom.dir,
      {
        ...initial,
        ...derived,
        ...(initial.agent_role ? { agent_role: initial.agent_role } : {}),
      },
      mode,
      allowUnsupported,
    );
    if (a.roles && !f["--graph"] && !a.ensure && !existsSync(join(geom.dir, COVER.bindingFile))) {
      await asWriter(() => projectHomeRoles(rootOrDir, out));
      return say(json, 0, {
        repo: rootOrDir,
        dir: geom.dir,
        done: out.done,
        kept: out.kept,
        left: [],
      });
    }
    persistBinding(geom, finalData, mode, out);
    if (session && finalData.graph && finalData.holon && finalData.agent_role && out.done.length)
      await session.prepared();
  } finally {
    await session?.close();
  }
  cleanLegacyClaudeHooks(rootOrDir, ritualsOf(bindingDataToMap(finalData)).on, out);
  cleanOpencodeRituals(rootOrDir, out);
  if (a.roles || !process.env[envName("BRIDGE_NO_UPDATE")]) {
    await asWriter(() => projectHomeRoles(rootOrDir, out));
  }
  const mig = consumeCoverMigrationNotice(geom.dir) ?? consumeCoverMigrationNotice(rootOrDir);
  const stillWarn = repoContractWarning(rootOrDir);
  const budgetWarn = repoAgentsBudgetWarning(geom.dir, undefined, rootOrDir);
  const warnings = [
    ...(stillWarn ? [stillWarn] : []),
    ...(budgetWarn ? [budgetWarn] : []),
    ...(mig && COVER.bindingFile
      ? [words(COVER_MIGRATE).notice(COVER.bindingFile, COVER.file, mig.dropped.join(", "))]
      : []),
  ];

  const listed = (ks?: string[]) => ks?.map((k) => `'${k}'`).join(", ");
  const left: { item: string; why: string }[] = out.left.map((item: PrepareLeft) => ({
    item,
    why: out.named?.[item]
      ? W.unread(item, out.named[item])
      : W.left(item, listed(item === "cover.rituals" ? out.rituals : out.repeated)),
  }));
  left.push(...heavyAgents(rootOrDir, W));
  say(json, left.length ? 3 : 0, {
    repo: rootOrDir,
    dir: geom.dir,
    mode,
    repository: geom.repository,
    ...(geom.subpath ? { subpath: geom.subpath } : {}),
    derived,
    ...(warnings.length ? { warnings } : {}),
    cover: finalData,
    done: out.done,
    kept: out.kept,
    left,
  });
}
