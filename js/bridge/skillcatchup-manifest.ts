// The set of one published release (#10122, #14570, @nks/nks-dev): the manifest its release build
// wrote (js/skills-manifest.mjs) names every file under skills/ and its hash. It is taken by the
// tag from the raw host, never from GitHub's REST API. An unpublished version has no tag and so
// no set: nothing of a candidate build can be laid in a home.
import { BRIDGE_SKILL, PRODUCT, SKILL_MANIFEST_FILE } from "../delivery/index.ts";
import { namedFetch } from "../shared/http.ts";
import { safeSkillName } from "../shared/skillroots.ts";
import { type TreeBlob, treeOfBlobs } from "../shared/skilltree.ts";
import { RAW_URL } from "./releases.ts";

export interface SkillManifest {
  version: string;
  names: string[];
  /** Git tree of each skill directory. */
  hashes: Record<string, string>;
  /** Git blob of each file, by its path under skills/. */
  files: Record<string, string>;
  executable: string[];
}
const ROOT = "skills/";
const isSha = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{40}$/.test(v);

/** A file of the release, by the release's tag. */
export const releaseFileUrl = (version: string, path: string): string =>
  [RAW_URL, `v${version}`, ...path.split("/")]
    .map((part, i) => (i ? encodeURIComponent(part) : part))
    .join("/");

// A tag's set does not change: one answer serves every session of the daemon; a failure is
// asked again.
const answers = new Map<string, Promise<SkillManifest>>();

export function pinnedSkillManifest(version: string): Promise<SkillManifest> {
  const known = answers.get(version);
  if (known) return known;
  const asked = readManifest(version);
  answers.set(version, asked);
  asked.catch(() => answers.delete(version));
  return asked;
}

async function readManifest(version: string): Promise<SkillManifest> {
  const r = await namedFetch(releaseFileUrl(version, SKILL_MANIFEST_FILE), {
    signal: AbortSignal.timeout(10_000),
  });
  if (r.status === 404) throw new Error("release_not_published");
  if (!r.ok) throw new Error(`manifest_http_${r.status}`);
  const body = parsed(await r.text());
  if (!body || !Array.isArray(body.files)) throw new Error("manifest_unreadable");
  if (body.version !== version) throw new Error("manifest_version_mismatch");
  return { version, ...inventory(body.files) };
}

function parsed(text: string): { version?: unknown; files?: unknown } | null {
  try {
    return JSON.parse(text) as { version?: unknown; files?: unknown } | null;
  } catch {
    return null;
  }
}

function inventory(listed: unknown[]): Omit<SkillManifest, "version"> {
  const hashes = Object.create(null) as Record<string, string>;
  const files = Object.create(null) as Record<string, string>;
  const blobs: TreeBlob[] = [];
  const names: string[] = [];
  for (const entry of listed as (Partial<Record<keyof TreeBlob, unknown>> | null)[]) {
    const path = entry?.path;
    if (
      typeof path !== "string" ||
      !path.startsWith(ROOT) ||
      path.includes("\\") ||
      path.includes("\0") ||
      path.split("/").some((p) => p === "." || p === ".." || !p)
    )
      throw new Error("invalid_manifest_path");
    const { mode, sha } = entry as TreeBlob;
    if (mode === "120000" || mode === "160000") throw new Error("source_link_or_submodule");
    const rel = path.slice(ROOT.length);
    if (!isSha(sha) || (mode !== "100644" && mode !== "100755") || Object.hasOwn(files, rel))
      throw new Error("invalid_or_duplicate_source_blob");
    files[rel] = sha;
    blobs.push({ path: rel, mode, sha });
    if (!path.endsWith("/SKILL.md")) continue;
    const name = /^([^/]+)\/SKILL\.md$/.exec(rel)?.[1];
    if (!name || !safeSkillName(name) || mode !== "100644")
      throw new Error("unsafe_or_ambiguous_skill_name");
    names.push(name);
  }
  names.sort();
  if (names.length > 128 || !names.includes(BRIDGE_SKILL) || !names.includes(PRODUCT))
    throw new Error("incomplete_skill_inventory");
  for (const name of names) {
    const inside = blobs.filter((b) => b.path.startsWith(`${name}/`));
    hashes[name] = treeOfBlobs(inside.map((b) => ({ ...b, path: b.path.slice(name.length + 1) })));
  }
  const executable = blobs.filter((b) => b.mode === "100755").map((b) => b.path);
  return { names, hashes, files, executable };
}
