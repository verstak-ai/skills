// The two steps of the command (#14570, @nks/nks-dev): its files (shim.ts) and its directory in PATH
// (shellpath.ts, winpath.ts). Each is safe to repeat: what stands is judged under the writer's
// lock, and the same is not written again.
import { errorMessage } from "../bridge/errors.ts";
import { asWriter, isKept, layFile, record, standing } from "../bridge/homewriter.ts";
import { readHomeLedger, type RegistryEdit } from "../shared/homeledger.ts";
import { type Done } from "./installsay.ts";
import { FISH_FILE, inPath, layBlock, PATH_LINE, shellFiles } from "./shellpath.ts";
import { commandDir, SHIM_MARK, shimFiles } from "./shim.ts";
import { addDir, powershell, readUserPath, type RunScript, writeUserPath } from "./winpath.ts";

/** A stand-in for probes: another platform's branch, another shell, a registry of paper. */
export interface Surroundings {
  platform: string;
  run?: RunScript;
}

/** Nothing stands there, or a file with our mark that was not left as the person's. */
function maybeOurs(path: string): boolean {
  const now = standing(path);
  if (now === null) return true;
  return now !== "other" && now.toString("utf8").includes(SHIM_MARK) && !isKept(path);
}

export async function layCommand({ platform }: Surroundings): Promise<Done> {
  const files = shimFiles(platform);
  const path = files[0].path;
  try {
    return await asWriter((): Done => {
      const foreign = files.find((f) => !maybeOurs(f.path));
      if (foreign) return { code: "command.foreign", path: foreign.path };
      const laid = files.map((f) => layFile(f.path, f.text, 0o755));
      return { code: laid.includes("laid") ? "command.laid" : "command.same", path };
    });
  } catch (e) {
    return { code: "command.failed", path, why: errorMessage(e) };
  }
}

export async function layPath(o: Surroundings & { modify: boolean }): Promise<Done> {
  const dir = commandDir(o.platform);
  if (o.platform === "win32") return layRegistry(dir, o);
  if (!o.modify)
    return inPath(dir)
      ? { code: "path.present", path: dir }
      : { code: "path.skipped", path: dir, why: PATH_LINE };
  const shell = shellFiles();
  const known = readHomeLedger().path.length > 0;
  if (inPath(dir) && !known) return { code: "path.present", path: dir };
  if (!shell) return { code: "path.unknown", path: process.env.SHELL ?? "", why: PATH_LINE };
  const shown = shell.files.join(", ");
  let at = shown;
  try {
    return await asWriter((): Done => {
      if (shell.fish) {
        const [file] = shell.files;
        if (!maybeOurs(file)) return { code: "path.failed", path: file, why: "foreign_file" };
        const laid = layFile(file, FISH_FILE) === "laid";
        return { code: laid ? "path.written" : "path.same", path: file };
      }
      let code: Done["code"] = "path.same";
      for (const file of shell.files) {
        at = file;
        const got = layBlock(file);
        if (got === "torn" || got === "edited")
          return { code: `path.${got}`, path: file, why: PATH_LINE };
        if (got === "written") code = "path.written";
      }
      return { code, path: shown };
    });
  } catch (e) {
    return { code: "path.failed", path: at, why: errorMessage(e) };
  }
}

async function layRegistry(dir: string, o: Surroundings & { modify: boolean }): Promise<Done> {
  const run = o.run ?? powershell;
  try {
    if (!o.modify) return { code: "path.skipped", path: dir, why: dir };
    return await asWriter((): Done => {
      const now = readUserPath(run);
      const next = addDir(now, dir);
      if (next === now) {
        const ours = readHomeLedger().path.some((e) => e.kind === "registry" && e.dir === dir);
        return { code: ours ? "path.same" : "path.present", path: dir };
      }
      const edit: RegistryEdit = { kind: "registry", dir, ...(now ? {} : { made: true }) };
      record((l) => void (l.path = [...l.path.filter((e) => e.kind !== "registry"), edit]));
      writeUserPath(now, next, run);
      return { code: "path.written", path: dir };
    });
  } catch (e) {
    return { code: "path.failed", path: dir, why: errorMessage(e) };
  }
}
