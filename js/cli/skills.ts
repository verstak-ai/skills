// `skills install|status|remove`: the flat set by hand (graph @nks/nks-dev, #14570) — the same
// laying as the catch-up at a seat and the update command (bridge/skilllay.ts). Install takes
// the latest published release; status and remove do not go to the network.
import { existsSync } from "node:fs";
import { dirname } from "node:path";

import { publishedTag } from "../bridge/releases.ts";
import { ForeignSkills, type LayResult, laySkills, removeSkills } from "../bridge/skilllay.ts";
import { readLegacyLock } from "../bridge/skilllegacy.ts";
import { ourSetStands, planSkills, setVersion } from "../bridge/skillplan.ts";
import { SKILLS, type SkillsWords } from "../delivery/index.ts";
import { homeBridgePath } from "../shared/home.ts";
import { setLang, words } from "../shared/lang.ts";
import { compareVersions } from "../shared/semver.ts";
import { readSkillLedger, skillsUnfinished } from "../shared/skillledger.ts";
import { sharedSkillRoot } from "../shared/skillroots.ts";
import { ownedSkillEntry } from "../shared/skilltree.ts";

type Out = (s: string) => void;
const out: Out = (s) => void process.stdout.write(s + "\n");
const sw = (): SkillsWords => words(SKILLS);
const list = (names: string[]): string => names.join(", ");
const installCommand = (): string => `node ${JSON.stringify(homeBridgePath())} skills install`;

function told(r: LayResult): string[] {
  const w = sw();
  const stands = setVersion(r.root);
  const lines: string[] = [];
  if (r.version && compareVersions(stands, r.version) > 0)
    lines.push(w.newer(r.root, stands ?? "?", r.version));
  else if (r.version)
    lines.push(
      r.updated ? w.laid(r.root, r.version, list(r.written)) : w.current(r.root, r.version),
    );
  else if (!r.removed.length) lines.push(w.nothingOurs(r.root));
  if (r.adopted.length && r.version) lines.push(w.adopted(r.adopted.length));
  if (r.removed.length) lines.push(w.removed(list(r.removed)));
  if (r.edited.length) lines.push(w.edited(list(r.edited)));
  for (const s of r.stranded) lines.push(w.stranded(s.path, s.from || "?"));
  if (r.version && r.updated) lines.push(w.newSession());
  return lines;
}

/** One laying told in words or JSON; a refusal is told and makes the exit code 1. */
async function run(move: () => Promise<LayResult>, json: boolean): Promise<void> {
  try {
    const r = await move();
    if (json) out(JSON.stringify({ ok: true, ...r }, null, 2));
    else told(r).forEach(out);
  } catch (e) {
    process.exitCode = 1;
    const error = (e as Error).message;
    const names = e instanceof ForeignSkills ? e.names : null;
    if (json) out(JSON.stringify({ ok: false, error, ...(names ? { names } : {}) }, null, 2));
    else out(names ? sw().foreign(list(names)) : sw().failed(error));
  }
}

/** The skills step of `update`: only a set that already stands here is updated. */
export async function updateSkills(version: string): Promise<void> {
  const root = sharedSkillRoot();
  try {
    if (!ourSetStands(readSkillLedger(), readLegacyLock(root)))
      return out(sw().notInstalled(installCommand()));
  } catch {
    /* an unreadable record is refused, and said, by the laying itself */
  }
  await run(() => laySkills({ version }), false);
}

async function latest(): Promise<string> {
  const tag = await publishedTag();
  if (!tag) throw new Error("release_tag_unknown");
  return tag.replace(/^v/, "");
}

function status(json: boolean): void {
  const w = sw();
  const root = sharedSkillRoot();
  const ledger = readSkillLedger();
  const legacy = readLegacyLock(root);
  const skills = Object.entries(ledger?.skills ?? {});
  const { edited } = planSkills(root, ledger, legacy, null);
  const missing = skills.filter(([, r]) => !existsSync(r.path)).map(([n]) => n);
  const links = [...new Set(skills.flatMap(([, r]) => r.links.map((l) => dirname(l.path))))].sort();
  const old = Object.entries(legacy?.skills ?? {}).filter(([n, e]) => ownedSkillEntry(n, e));
  const unfinished = skillsUnfinished(ledger);
  if (json) {
    const { version = null } = ledger ?? {};
    const names = skills.map(([n]) => n);
    const legacyNames = old.map(([n]) => n);
    return out(
      JSON.stringify(
        {
          root,
          version,
          unfinished,
          skills: names,
          edited,
          missing,
          links,
          legacy: legacyNames,
        },
        null,
        2,
      ),
    );
  }
  if (ledger) out(w.status(root, ledger.version, skills.length));
  else if (!old.length) out(w.nothingOurs(root));
  if (unfinished) out(w.unfinished());
  if (missing.length) out(w.missing(list(missing)));
  if (edited.length) out(w.edited(list(edited)));
  if (links.length) out(w.links(list(links)));
  if (old.length) out(w.legacy(old.length, installCommand()));
}

export async function runSkills(argv: string[]): Promise<void> {
  const json = argv.includes("--json");
  const at = argv.indexOf("--lang");
  setLang(argv[at + 1]);
  const [verb, ...more] = argv.filter(
    (a, i) => a !== "--json" && (at < 0 || (i !== at && i !== at + 1)),
  );
  if (more.length || !["install", "status", "remove"].includes(verb ?? "")) {
    out(sw().usage());
    process.exitCode = 2;
  } else if (verb === "install")
    await run(async () => laySkills({ version: await latest() }), json);
  else if (verb === "remove") await run(() => removeSkills(), json);
  else {
    try {
      status(json);
    } catch (e) {
      out(sw().failed((e as Error).message));
      process.exitCode = 1;
    }
  }
}
