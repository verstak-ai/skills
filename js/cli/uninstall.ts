// `uninstall [--purge]`: takes away what the delivery put into the home, by its record (#14654,
// @nks/nks-dev). What is not provably ours stays and is named, by every run and under --purge too.
// The daemon and the bridge go last, and only when all the rest is gone: while the bridge stands,
// the removal can be repeated.
import { existsSync } from "node:fs";
import { dirname } from "node:path";

import { readArgs, setConfig } from "../bridge/config.ts";
import { asWriter, dropFile, record } from "../bridge/homewriter.ts";
import { envName, LANGS } from "../delivery/index.ts";
import { homeBridgePath } from "../shared/home.ts";
import { readHomeLedger } from "../shared/homeledger.ts";
import { setLang } from "../shared/lang.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { REFUSAL, writerRefusal } from "./admission.ts";
import { stopDaemon } from "./daemonstop.ts";
import { EXIT, flagsOf, iw, type Reporter, reporter } from "./installsay.ts";
import { commandDir, shimFiles } from "./shim.ts";
import { takeOver } from "./takeover.ts";
import {
  dropPathEdit,
  emptyDirs,
  nameKept,
  outsideHome,
  partOf,
  purgeHome,
  take,
  takeSkills,
} from "./uninstallsteps.ts";
import { powershell, type RunScript } from "./winpath.ts";

export async function uninstall(
  reported: Reporter,
  o: { purge: boolean; platform: string; run?: RunScript },
): Promise<number> {
  const home = homeBridgePath();
  const authDir = authDirFromEnv();
  const command = shimFiles(o.platform).map((f) => f.path);
  let left = false;
  const say: Reporter = {
    ...reported,
    event(name, code, more) {
      left ||= code.endsWith(".edited");
      reported.event(name, code, more);
    },
  };
  const undecided = await takeOver();
  for (const { path, why } of undecided) {
    say.event("step", `${partOf(path)}.failed`, { path, needs: "network" });
    say.words(iw().notRemoved(path, why));
  }
  let ok = !undecided.length;
  const kept = await nameKept(say);
  const { files, path: edits } = readHomeLedger();
  const drop = (path: string): Promise<boolean> =>
    kept.includes(path)
      ? Promise.resolve(true)
      : take(say, partOf(path), path, () => dropFile(path));
  ok = (await takeSkills(say, kept)) && ok;
  for (const path of Object.keys(files).filter((p) => ![...command, home].includes(p)))
    ok = (await drop(path)) && ok;
  for (const e of edits) {
    const place = e.kind === "shell" ? e.file : e.dir;
    ok = (await take(say, "path", place, () => dropPathEdit(e, o.run ?? powershell))) && ok;
  }
  if (ok) for (const path of command) ok = (await drop(path)) && ok;
  ok &&= await stopDaemon(authDir, say);
  ok &&= await drop(home);
  if (ok) {
    // A session's thin bridge may have raised the daemon again while the file was there.
    ok = await stopDaemon(authDir, say);
    if (o.platform === "win32") emptyDirs(commandDir(o.platform), 2);
    await asWriter(() =>
      record((l) => {
        delete l.version;
        delete l.begun;
        delete l.door;
      }),
    );
  }
  if (ok && o.purge) {
    const elsewhere = outsideHome(authDir);
    ok = await take(say, "state", dirname(home), purgeHome);
    // A sign-in kept elsewhere by the variable: a directory of the person's choice is not swept.
    if (elsewhere) {
      ok = false;
      say.event("step", "state.failed", { path: authDir, needs: "person" });
      say.words(iw().notRemoved(authDir, envName("BRIDGE_AUTH_DIR")));
    }
  }
  emptyDirs(dirname(home), 1);
  say.event("done", ok ? "uninstalled" : "partial", ok ? {} : { needs: "person" });
  if (ok) say.words(iw().notOurs());
  const again = existsSync(home) ? `node ${JSON.stringify(home)} uninstall` : null;
  say.words(ok ? iw().uninstalled(o.purge, dirname(home), left) : iw().uninstallPartial(again));
  return ok ? EXIT.ok : EXIT.partial;
}

export async function runUninstall(argv: string[]): Promise<void> {
  const lang = new RegExp(`^(${LANGS.join("|")})$`);
  const { on, values, bad } = flagsOf(argv, ["--json", "--purge"], { "--lang": lang });
  try {
    setConfig(readArgs([]));
  } catch {
    /* an unreadable server choice is no matter of the removal */
  }
  setLang(values["--lang"]);
  const say = reporter(argv.includes("--json"));
  if (bad !== null) {
    say.event("failed", "usage", { needs: "usage" });
    say.words(iw().refused("usage", { path: "", why: bad }));
    say.words(iw().uninstallUsage());
    process.exitCode = EXIT.usage;
    return;
  }
  try {
    const purge = on.has("--purge");
    process.exitCode = await uninstall(say, { purge, platform: process.platform });
  } catch (e) {
    const { code, path, why } = writerRefusal(e, homeBridgePath());
    const [exit, needs] = REFUSAL[code];
    say.event("failed", code, { path, needs });
    say.words(iw().refused(code, { path, why }));
    process.exitCode = exit;
  }
}
