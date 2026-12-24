// What releases before the record laid (#14570, #14654, @nks/nks-dev). A mark or a version in a file only
// claims that it is ours: the person may have edited it since. It is taken into the record when its
// bytes are proven — the ones a release published, or the very text a role is rendered to; proven
// otherwise, it is the person's from now on; not proven for want of the network, it is undecided.
import { homedir } from "node:os";
import { join } from "node:path";

import { errorMessage } from "../bridge/errors.ts";
import { opencodePluginPath } from "../bridge/homelay.ts";
import { asWriter, record, standing } from "../bridge/homewriter.ts";
import { publishedBlob } from "../bridge/published.ts";
import { fetchSetup, readLatest, setupPathOf } from "../bridge/update.ts";
import { BRIDGE_FILE, LANGS, PLUGIN_FILE, ROLES, type RoleSpec } from "../delivery/index.ts";
import { homeBridgePath } from "../shared/home.ts";
import { readHomeLedger } from "../shared/homeledger.ts";
import { blobHash } from "../shared/skilltree.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { VERSION, versionIn } from "../shared/version.ts";
import { ourRole, renderClaudeRole, renderOpencodeRole, roleParents } from "./prepareroles.ts";

interface Claim {
  path: string;
  claims: (text: string) => boolean;
  proven: (body: Buffer) => Promise<boolean>;
}

const build = (path: string, file: string): Claim => ({
  path,
  claims: (text) => !!versionIn(text),
  proven: async (body) =>
    (await publishedBlob(versionIn(body.toString("utf8")) ?? "", file)) === blobHash(body),
});

function setupClaim(): Claim {
  const home = standing(homeBridgePath());
  const stood = Buffer.isBuffer(home) ? versionIn(home.toString("utf8")) : null;
  const versions = new Set([stood, readLatest(authDirFromEnv())?.version, VERSION]);
  return {
    path: setupPathOf(authDirFromEnv()),
    claims: () => true,
    proven: async (body) => {
      for (const v of versions)
        if (v && body.equals(Buffer.from((await fetchSetup(`v${v}`, true)) ?? ""))) return true;
      return false;
    },
  };
}

const role = (path: string, r: RoleSpec, texts: string[]): Claim => ({
  path,
  claims: (text) => ourRole(text, r.name),
  proven: async (body) => texts.includes(body.toString("utf8")),
});

function claims(): Claim[] {
  const at = (...dir: string[]): string => join(homedir(), ...dir, "agents");
  return [
    build(homeBridgePath(), BRIDGE_FILE),
    build(opencodePluginPath(), PLUGIN_FILE),
    setupClaim(),
    ...ROLES.flatMap((r) => [
      role(
        join(at(".claude"), `${r.name}.md`),
        r,
        LANGS.flatMap((l) => roleParents().map((p) => renderClaudeRole(r, l, p))),
      ),
      role(
        join(at(".config", "opencode"), `${r.name}.md`),
        r,
        LANGS.map((l) => renderOpencodeRole(r, l)),
      ),
    ]),
  ];
}

/** Judge what stands without a record; returns what could not be judged and why. */
export async function takeOver(): Promise<{ path: string; why: string }[]> {
  const undecided: { path: string; why: string }[] = [];
  const { files, kept = [] } = readHomeLedger();
  for (const { path, claims: claimed, proven } of claims()) {
    if (files[path] || kept.includes(path)) continue;
    const body = standing(path);
    if (!Buffer.isBuffer(body) || !claimed(body.toString("utf8"))) continue;
    try {
      const ours = await proven(body);
      await asWriter(() =>
        record((l) => {
          if (ours) l.files[path] = { sha: blobHash(body) };
          else l.kept = [...(l.kept ?? []), path];
        }),
      );
    } catch (e) {
      undecided.push({ path, why: errorMessage(e) });
    }
  }
  return undecided;
}
