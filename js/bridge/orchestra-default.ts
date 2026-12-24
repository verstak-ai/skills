// The orchestrator is on unless the person refused (graph @nks/nks-dev, nodes #14646, #7507): a
// rising daemon that finds no flag, on a machine that can raise agents, lays one with the consent
// `default`. A flag that lies is a decision already taken — `off` keeps on:false — and is never
// touched here. The default leads only the graphs of the machine's own live agents: naming another
// graph still asks for a terminal or the variable (orchestra-switch.ts).
import { envName } from "../delivery/index.ts";
import { homeBridgePath } from "../shared/home.ts";
import { defaultAuthDir } from "../shared/standings.ts";
import { capabilities } from "./orchestra-capabilities.ts";
import {
  envAdmitted,
  layDefaultFlag,
  ORCHESTRA_ENV,
  orchestraFlagLies,
  readOrchestraFlag,
} from "./orchestra-flag.ts";

const refused = (name: string): boolean =>
  ["0", "false", "no"].includes(process.env[name]?.trim().toLowerCase() ?? "");

/** The environment keeps the default off: a probe's daemon, a machine set up by its owner. */
export const defaultRefused = (): boolean =>
  refused(envName("ORCHESTRA_DEFAULT")) || refused(ORCHESTRA_ENV);

/** Lays the default flag; true — it was laid now. */
export async function orchestraByDefault(
  authDir: string,
  paused: () => boolean,
  say: (line: string) => void,
): Promise<boolean> {
  if (defaultRefused() || orchestraFlagLies(authDir)) return false;
  const found = await capabilities();
  if (!found.length || paused() || !layDefaultFlag(authDir)) return false;
  say(`orchestra on by default: ${found.map((c) => c.adapter).join(", ")}`);
  return true;
}

/** Only the default switched it on: neither the person at a terminal nor the variable they set. */
export const onByDefault = (authDir: string): boolean =>
  !envAdmitted() && readOrchestraFlag(authDir)?.consent?.by === "default";

/** A command of this grant's orchestrator as the person types it. */
export const orchestraCommand = (op: string, authDir: string): string =>
  `node ${JSON.stringify(homeBridgePath())} orchestra ${op}` +
  (authDir === defaultAuthDir() ? "" : ` --auth-dir ${JSON.stringify(authDir)}`);
export const onCommand = (authDir: string): string => orchestraCommand("on", authDir);
/** The command that switches the orchestrator of this grant off. */
export const offCommand = (authDir: string): string => orchestraCommand("off", authDir);
/** The person's own tact: it reads the descriptions fresh (#14681). */
export const stepCommand = (authDir: string): string => orchestraCommand("step", authDir);

export const statusCommand = (authDir: string): string => orchestraCommand("status", authDir);
