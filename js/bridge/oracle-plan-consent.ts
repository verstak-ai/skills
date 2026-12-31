// The person's two words that open local planning (graph @nks/nks-dev, node #15812), each a file of
// its own beside the grant, read anew at every use:
//   <authDir>/oracle-plan/@owner+slug.json       — this graph's text may go to this model in this
//                                                  harness; removed — withdrawn;
//   <authDir>/oracle-plan/subscription-<h>.json  — the harness runs on a subscription, with no paid
//                                                  API behind it. The bridge cannot establish that
//                                                  itself: without the file it is not confirmed.
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const VERSION = 1;
const DIR = "oracle-plan";
/** Harnesses the planner can launch; any other is refused as not supported. */
export const PLAN_HARNESSES = ["claude"] as const;
export type PlanHarness = (typeof PLAN_HARNESSES)[number];

export interface PlanConsent {
  server: string;
  realm: string;
  harness: PlanHarness;
  model: string;
}

/** A graph is named by its address: a number may come to mean another graph. */
export const isPlanGraph = (realm: string): boolean =>
  /^@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(realm) && !/\/mind$/i.test(realm);
/** A model name that cannot be read as a flag. */
export const isPlanModel = (model: unknown): model is string =>
  typeof model === "string" && /^[A-Za-z0-9][\w.:/@[\]-]*$/.test(model);

const consentPath = (authDir: string, realm: string): string =>
  join(authDir, DIR, `${realm.replace("/", "+")}.json`);
const attestPath = (authDir: string, harness: PlanHarness): string =>
  join(authDir, DIR, `subscription-${harness}.json`);
const serverOf = (url: unknown): string => String(url).replace(/\/+$/, "");

function readRow(path: string): Record<string, unknown> | null {
  try {
    const row = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown> | null;
    return row?.version === VERSION ? row : null;
  } catch {
    return null;
  }
}

/** The consent standing right now for this graph on this server; null — none. */
export function planConsent(authDir: string, server: string, realm: string): PlanConsent | null {
  if (!isPlanGraph(realm)) return null;
  const row = readRow(consentPath(authDir, realm));
  const harness = PLAN_HARNESSES.find((h) => h === row?.harness);
  if (!row || !harness || row.realm !== realm || !isPlanModel(row.model)) return null;
  if (serverOf(row.server) !== serverOf(server)) return null;
  return { server, realm, harness, model: row.model };
}

/** Whether the person attested that the harness runs on a subscription. */
export function planAttested(authDir: string, harness: PlanHarness): boolean {
  const row = readRow(attestPath(authDir, harness));
  return row?.harness === harness && row.mode === "subscription";
}

function writeRow(path: string, authDir: string, row: object): void {
  mkdirSync(join(authDir, DIR), { recursive: true, mode: 0o700 });
  const tmp = `${path}.tmp-${process.pid}`;
  const at = new Date().toISOString();
  writeFileSync(tmp, JSON.stringify({ version: VERSION, ...row, at }) + "\n", { mode: 0o600 });
  renameSync(tmp, path);
}

export const grantPlan = (authDir: string, consent: PlanConsent): void =>
  writeRow(consentPath(authDir, consent.realm), authDir, consent);
export const revokePlan = (authDir: string, realm: string): void =>
  rmSync(consentPath(authDir, realm), { force: true });
export const attestPlan = (authDir: string, harness: PlanHarness): void =>
  writeRow(attestPath(authDir, harness), authDir, { harness, mode: "subscription" });
export const unattestPlan = (authDir: string, harness: PlanHarness): void =>
  rmSync(attestPath(authDir, harness), { force: true });

/** The names of the files as they lie, for the command's status. */
export function planFiles(authDir: string): string[] {
  try {
    return readdirSync(join(authDir, DIR)).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
}
