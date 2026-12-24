// The executables of a published release (#14570, @nks/nks-dev): the bridge and the OpenCode plugin
// lie under skills/, so the release's own manifest names the git hash of each. Nothing reaches the
// person's home whose bytes are not those: a candidate marked as a release has no tag and so no
// manifest, and a file that came wrong over the network does not match.
import { BRIDGE_SKILL } from "../delivery/index.ts";
import { namedFetch } from "../shared/http.ts";
import { blobHash } from "../shared/skilltree.ts";
import { pinnedSkillManifest, releaseFileUrl } from "./skillcatchup-manifest.ts";

/** Bytes that are not the published release's, or a release that names no such file. */
export class NotPublished extends Error {}

const inSkills = (file: string): string => `${BRIDGE_SKILL}/scripts/${file}`;

export async function publishedHash(version: string, file: string): Promise<string> {
  const { files } = await pinnedSkillManifest(version);
  const sha = files[inSkills(file)];
  if (!sha) throw new NotPublished(`file_not_in_release: ${file} v${version}`);
  return sha;
}

/**
 * The git hash of the file as the release published it, for releases before the manifest too: those
 * are asked for the file itself. null — there is no such release or no such file in it.
 */
export async function publishedBlob(version: string, file: string): Promise<string | null> {
  try {
    return await publishedHash(version, file);
  } catch (e) {
    if (e instanceof NotPublished) return null;
    if ((e as Error).message !== "release_not_published") throw e;
  }
  const res = await rawFile(version, file);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`file_http_${res.status}: ${file}`);
  return blobHash(Buffer.from(await res.arrayBuffer()));
}

const rawFile = (version: string, file: string): Promise<Response> =>
  namedFetch(releaseFileUrl(version, `skills/${inSkills(file)}`), {
    signal: AbortSignal.timeout(60_000),
  });

export async function assertPublished(version: string, file: string, body: Buffer): Promise<void> {
  if (blobHash(body) !== (await publishedHash(version, file)))
    throw new NotPublished(`file_hash_mismatch: ${file} v${version}`);
}

/** Download the file by the release's tag; other bytes than the release's are refused. */
export async function fetchPublished(version: string, file: string): Promise<Buffer> {
  await publishedHash(version, file);
  const res = await rawFile(version, file);
  if (!res.ok) throw new Error(`file_http_${res.status}: ${file}`);
  const body = Buffer.from(await res.arrayBuffer());
  await assertPublished(version, file, body);
  return body;
}
