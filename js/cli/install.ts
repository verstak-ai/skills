// `install`: this very file puts the delivery into the person's home (#14570, @nks/nks-dev). There is
// no other installer: a script of the first installation, a plugin of a host or a person run this
// command, and the code that lays is the one that works as the bridge every day. Every step looks
// at what stands and is safe to repeat; a break is finished by the next run.
import { readArgs, setConfig } from "../bridge/config.ts";
import { errorMessage } from "../bridge/errors.ts";
import { newerHome } from "../bridge/homealign.ts";
import { layHomeBridge, wasLaid } from "../bridge/homelay.ts";
import { asWriter, beginInstall, record } from "../bridge/homewriter.ts";
import { modeLine } from "../bridge/orchestra-auto-words.ts";
import { reexec } from "../bridge/update.ts";
import { envName, LANGS } from "../delivery/index.ts";
import { homeBridgePath } from "../shared/home.ts";
import { setLang } from "../shared/lang.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { VERSION } from "../shared/version.ts";
import { admit, assertHome, REFUSAL, Refused, writerRefusal } from "./admission.ts";
import { layCommand, layPath, type Surroundings } from "./commandstep.ts";
import { installPlan } from "./installplan.ts";
import { type Done, EXIT, flagsOf, incomplete, iw, type Reporter, reporter } from "./installsay.ts";
import {
  layOpencode,
  layRoles,
  laySet,
  laySetup,
  permitAuto,
  refuseOrchestra,
} from "./installsteps.ts";
import { shimFiles } from "./shim.ts";

const FLAGS = ["--json", "--plan", "--no-modify-path", "--no-orchestra", "--auto"];
const VALUES = {
  "--door": /^[a-z][a-z0-9_.-]*@[\w.+-]+$/i,
  "--lang": new RegExp(`^(${LANGS.join("|")})$`),
};

export interface InstallOptions extends Surroundings {
  modify: boolean;
  orchestra: boolean;
  /** The person asks for raised agents without confirmations (#14853). */
  auto: boolean;
  /** Name the places and write nothing. */
  plan: boolean;
  door?: string;
}

export async function runInstall(argv: string[]): Promise<void> {
  const { on, values, bad } = flagsOf(argv, FLAGS, VALUES);
  try {
    setConfig(readArgs([]));
  } catch {
    /* an unreadable server choice is no matter of the installation */
  }
  setLang(values["--lang"]);
  const say = reporter(on.has("--json") || argv.includes("--json"));
  try {
    if (bad !== null) throw new Refused("usage", "", bad);
    if (on.has("--auto") && on.has("--no-orchestra"))
      throw new Refused("usage", "", "--auto --no-orchestra");
    const body = await admit();
    // A newer home is not lowered: it goes on with the installation itself, by its own code.
    const newer = !process.env[envName("BRIDGE_REEXEC")] && newerHome();
    if (newer) return reexec(newer, ["install", ...argv]);
    assertHome(body);
    process.exitCode = await install(body, say, {
      platform: process.platform,
      modify: !on.has("--no-modify-path"),
      orchestra: !on.has("--no-orchestra"),
      auto: on.has("--auto"),
      plan: on.has("--plan"),
      door: values["--door"],
    });
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    const [exit, needs] = REFUSAL[e.code];
    say.event("failed", e.code, { ...(e.path ? { path: e.path } : {}), needs });
    say.words(iw().refused(e.code, { path: e.path, why: e.why }));
    if (e.code === "usage") say.words(iw().usage());
    process.exitCode = exit;
  }
}

/** The steps over an admitted file; returns the exit code. */
export async function install(body: Buffer, say: Reporter, o: InstallOptions): Promise<number> {
  const home = homeBridgePath();
  const [command] = shimFiles(o.platform);
  const plan = installPlan(o);
  for (const [code, path] of plan) say.event("plan", code, { path });
  if (o.plan) {
    say.words(iw().planned(VERSION, plan.map(([, path]) => `  ${path}`).join("\n")));
    say.event("done", "planned");
    return EXIT.ok;
  }
  say.words(iw().title(VERSION));
  beginInstall(VERSION);
  // The bridge first: everything else is of use only with it, and it can finish the rest.
  const bridge = await asWriter(() => layHomeBridge(VERSION, body)).catch((e: unknown) => {
    throw writerRefusal(e, home);
  });
  if (bridge === "link" || bridge === "foreign") throw new Refused(`home_${bridge}`, home);
  say.step({ code: wasLaid(bridge) ? "bridge.laid" : "bridge.same", path: home });
  const done: Done[] = [];
  const steps = [
    () => layCommand(o),
    () => layPath(o),
    layOpencode,
    laySetup,
    layRoles,
    laySet,
    ...(o.orchestra ? [] : [refuseOrchestra]),
    ...(o.auto ? [() => permitAuto(say.words)] : []),
  ];
  for (const step of steps)
    for (const d of [await step()].flat()) {
      done.push(d);
      say.step(d);
    }
  const partial = done.some((d) => incomplete(d.code));
  beginInstall(null);
  try {
    await asWriter(() =>
      record((l) => {
        if (o.door) l.door = o.door;
        if (partial) l.begun = VERSION;
        else {
          delete l.begun;
          l.version = VERSION;
        }
      }),
    );
  } catch (e) {
    throw writerRefusal(new Error(errorMessage(e)), home);
  }
  if (done.some((d) => d.code === "path.written")) say.words(iw().newTerminal(command.path));
  say.event("done", partial ? "partial" : "installed", {
    path: home,
    ...(partial ? { needs: "person" as const } : {}),
  });
  say.words(partial ? iw().partial() : iw().installed(VERSION));
  // A door shows these words to its person: the mode of raised agents and the one command (#14850).
  if (o.orchestra) say.words(modeLine(authDirFromEnv()));
  return partial ? EXIT.partial : EXIT.ok;
}
