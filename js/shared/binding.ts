// Reading and writing the workspace binding file (COVER.bindingFile) or its home-registry
// entry (shared/folderreg.ts), with invisible legacy front matter translation
// (shared/covermigrate.ts; graph @nks/nks-dev, nodes #12877, #12884, #12885).
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { COVER } from "../delivery/patterns/cover.ts";
import {
  findBindingUpwardOnly,
  readDirectBindingOnly,
  type ResolvedBinding,
} from "./binding-read.ts";
import {
  type MigratableKeys,
  migrateLegacyCover,
  originRepository,
  renderBindingYaml,
} from "./covermigrate.ts";
import { type FolderBindingData, writeRegistryBinding } from "./folderreg.ts";

export {
  bindingDataToMap,
  type BindingFinder,
  findBindingUpwardOnly,
  mapToBindingData,
  parseBindingYaml,
  type ReadBindingKeys,
  readDirectBindingOnly,
  type ResolvedBinding,
} from "./binding-read.ts";
export { BINDING_FIELDS, renderBindingYaml, yamlScalar } from "./covermigrate.ts";
export type { FolderBindingData } from "./folderreg.ts";

/** Direct binding of dir itself (migrating legacy cover first when bindingFile is configured). */
export function readDirectBinding(
  dir: string,
  cover: MigratableKeys = COVER,
  authDir?: string,
): { source: "file" | "registry"; data: FolderBindingData; raw?: Map<string, string> } | null {
  if (!cover.bindingFile) return null;
  migrateLegacyCover(dir, cover, authDir);
  return readDirectBindingOnly(dir, cover, authDir);
}

/** Nearest binding at dir or an ancestor directory (stopping before $HOME when outside git). */
export function findBindingUpward(
  dir: string,
  cover: MigratableKeys = COVER,
  authDir?: string,
  ceiling?: string | null,
): ResolvedBinding | null {
  return findBindingUpwardOnly(dir, cover, authDir, ceiling, (at, canMigrate) => {
    if (canMigrate) migrateLegacyCover(at, cover, authDir);
  });
}

export function writeBindingFile(
  dir: string,
  data: FolderBindingData,
  bindingFile = COVER.bindingFile,
): string {
  const path = join(dir, bindingFile);
  writeFileSync(path, renderBindingYaml(data));
  return path;
}

/** Backfill `repository` in local bindingFile / registry when `origin` appears on git push. */
export function backfillLocalOrigin(
  gitRoot: string,
  authDir?: string,
): { graph: string; holon?: string; repository: string } | null {
  const bound = readDirectBinding(gitRoot, COVER, authDir);
  if (!bound?.data.graph) return null;
  const repository = bound.data.repository || originRepository(gitRoot);
  if (!repository) return null;
  if (!bound.data.repository) {
    const next = { ...bound.data, repository };
    try {
      if (bound.source === "registry") writeRegistryBinding(gitRoot, next, authDir);
      else writeBindingFile(gitRoot, next, COVER.bindingFile);
    } catch {
      return null;
    }
  }
  return { graph: bound.data.graph, holon: bound.data.holon, repository };
}
