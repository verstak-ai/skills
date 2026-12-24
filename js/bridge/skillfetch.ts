// The bytes of a release's skills (#14570, @nks/nks-dev): from the raw host by the release's
// tag, every file checked against the release's manifest before anyone writes it. A file that
// already lies on disk with the needed hash is taken from there.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { namedFetch } from "../shared/http.ts";
import { blobHash } from "../shared/skilltree.ts";
import { releaseFileUrl, type SkillManifest } from "./skillcatchup-manifest.ts";
import { filesOf } from "./skillstage.ts";

const PARALLEL = 8;

export function onDisk(root: string, path: string): Buffer | null {
  try {
    return readFileSync(join(root, ...path.split("/")));
  } catch {
    return null;
  }
}

/** Add to `bytes` every file of the named skills it does not hold yet. */
export async function fetchSkills(
  root: string,
  manifest: SkillManifest,
  names: string[],
  bytes: Map<string, Buffer>,
  signal: AbortSignal,
): Promise<void> {
  const queue = names.flatMap((n) => filesOf(manifest, n)).filter((p) => !bytes.has(p));
  const one = async (path: string): Promise<void> => {
    const need = manifest.files[path];
    let body = onDisk(root, path);
    if (!body || blobHash(body) !== need) {
      const url = releaseFileUrl(manifest.version, `skills/${path}`);
      const res = await namedFetch(url, { signal });
      if (!res.ok) throw new Error(`file_http_${res.status}: ${path}`);
      body = Buffer.from(await res.arrayBuffer());
      if (blobHash(body) !== need) throw new Error(`file_hash_mismatch: ${path}`);
    }
    bytes.set(path, body);
  };
  const worker = async (): Promise<void> => {
    for (let path = queue.shift(); path; path = queue.shift()) await one(path);
  };
  try {
    await Promise.all(Array.from({ length: PARALLEL }, worker));
  } catch (e) {
    queue.length = 0;
    throw signal.aborted ? new Error("download_timeout", { cause: e }) : e;
  }
}
