// The person's two words that open local planning (graph @nks/nks-dev, nodes #15812, #15838), each a
// file of its own beside the grant, read anew at every use:
//   <authDir>/oracle-plan/@owner+slug.json      — this graph's text may go to these models in these
//                                                 harnesses; removed — withdrawn;
//   <authDir>/oracle-plan/subscription-<p>.json — the provider, connected the way and at the address
//                                                 recorded here for each harness, is paid by a
//                                                 subscription. The bridge cannot establish that
//                                                 itself; where the harness shows a sign-in by
//                                                 subscription, no word is needed. A connection seen
//                                                 changed takes its word away for good.
// last.json there is the bridge's own: what became of the last attempt to plan (#15844).
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { type PlanRoute, routePrint } from "./oracle-plan-adapter.ts";

const VERSION = 1;
const DIR = "oracle-plan";
const LAST = "last.json";
/** The harnesses of the registry, in the order they are tried (oracle-plan-adapters.ts). */
export const PLAN_HARNESSES = ["opencode", "codex", "dsh", "pi", "claude"] as const;
export type PlanHarness = (typeof PLAN_HARNESSES)[number];

export interface PlanRun {
  harness: PlanHarness;
  model: string;
}
export interface PlanConsent {
  server: string;
  realm: string;
  runs: PlanRun[];
}
export interface PlanNote {
  realm: string;
  /** The harness that made the plan; null — none did. */
  harness: PlanHarness | null;
  why: string;
  ms: number;
}

/** A graph is named by its address: a number may come to mean another graph. */
export const isPlanGraph = (realm: string): boolean =>
  /^@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(realm) && !/\/mind$/i.test(realm);
/** A model name that cannot be read as a flag. */
export const isPlanModel = (model: unknown): model is string =>
  typeof model === "string" && /^[A-Za-z0-9][\w.:/@#[\]-]*$/.test(model);
export const isPlanProvider = (name: unknown): name is string =>
  typeof name === "string" && /^[A-Za-z0-9][\w.-]*$/.test(name);

const pathOf = (authDir: string, file: string): string => join(authDir, DIR, file);
const consentFile = (realm: string): string => `${realm.replace("/", "+")}.json`;
const attestFile = (provider: string): string => `subscription-${provider}.json`;
const serverOf = (url: unknown): string => String(url).replace(/\/+$/, "");

function readRow(authDir: string, file: string): Record<string, unknown> | null {
  try {
    const row = JSON.parse(readFileSync(pathOf(authDir, file), "utf8")) as Record<
      string,
      unknown
    > | null;
    return row?.version === VERSION ? row : null;
  } catch {
    return null;
  }
}

function writeRow(authDir: string, file: string, row: object): void {
  mkdirSync(join(authDir, DIR), { recursive: true, mode: 0o700 });
  const path = pathOf(authDir, file);
  const tmp = `${path}.tmp-${process.pid}`;
  const at = new Date().toISOString();
  writeFileSync(tmp, JSON.stringify({ version: VERSION, ...row, at }) + "\n", { mode: 0o600 });
  renameSync(tmp, path);
}

function runOf(row: unknown): PlanRun | null {
  const { harness, model } = (row ?? {}) as Record<string, unknown>;
  const known = PLAN_HARNESSES.find((h) => h === harness);
  return known && isPlanModel(model) ? { harness: known, model } : null;
}

// 8.51.0 wrote its one harness and model in the row itself.
const runsOf = (row: Record<string, unknown> | null): PlanRun[] =>
  (Array.isArray(row?.runs) ? (row.runs as unknown[]) : [row])
    .map(runOf)
    .filter((r): r is PlanRun => r !== null);

/** The consent standing right now for this graph on this server; null — none. */
export function planConsent(authDir: string, server: string, realm: string): PlanConsent | null {
  if (!isPlanGraph(realm)) return null;
  const row = readRow(authDir, consentFile(realm));
  if (row?.realm !== realm || serverOf(row.server) !== serverOf(server)) return null;
  const runs = runsOf(row);
  return runs.length ? { server, realm, runs } : null;
}

export const consentsTo = (consent: PlanConsent | null, run: PlanRun): boolean =>
  !!consent?.runs.some((r) => r.harness === run.harness && r.model === run.model);

/** The usual home in a word's key; any other stands there by its full path. */
const USUAL = "~";
/** Whose word it is: the harness and its home (#15898). */
const wordKey = (harness: PlanHarness, { home }: PlanRoute): string =>
  `${harness} ${home ?? USUAL}`;
/** 8.52.0 named no home, 8.53.0 left the usual one out: for which home it was said is unknown (#15924). */
const homeless = (key: string): boolean => !key.includes(" ");

/** Every connection the file names, the words no longer in force too. */
function wordsSaid(authDir: string, provider: string): Record<string, unknown> {
  const row = readRow(authDir, attestFile(provider));
  const said = row?.provider === provider && row.mode === "subscription" ? row.routes : null;
  return said && typeof said === "object" ? { ...said } : {};
}
/** The word for one connection; a word that names no home answers for none. */
const wordFor = (authDir: string, harness: PlanHarness, route: PlanRoute): unknown =>
  wordsSaid(authDir, route.provider)[wordKey(harness, route)];
function writeWords(authDir: string, provider: string, routes: Record<string, unknown>): void {
  if (!Object.keys(routes).length) return unattestPlan(authDir, provider);
  writeRow(authDir, attestFile(provider), { provider, mode: "subscription", routes });
}

/** Whether this very connection is known to be paid by a subscription. */
export const planPaid = (authDir: string, harness: PlanHarness, route: PlanRoute): boolean =>
  route.subscription || wordFor(authDir, harness, route) === routePrint(route);

/** A connection seen now: when it is not the one the person spoke for, their word is gone (#15838). */
export function planSeen(authDir: string, harness: PlanHarness, route: PlanRoute): void {
  const key = wordKey(harness, route);
  const { [key]: word, ...others } = wordsSaid(authDir, route.provider);
  if (word === undefined || word === routePrint(route)) return;
  writeWords(authDir, route.provider, others);
}

/** One harness — one model for the graph; the other harnesses' words stay. */
export function grantPlan(authDir: string, server: string, realm: string, run: PlanRun): void {
  const others = (planConsent(authDir, server, realm)?.runs ?? []).filter(
    (r) => r.harness !== run.harness,
  );
  writeRow(authDir, consentFile(realm), { server, realm, runs: [...others, run] });
}
export const revokePlan = (authDir: string, realm: string): void =>
  rmSync(pathOf(authDir, consentFile(realm)), { force: true });
/** The word for one harness's connection; those for the others stay, in force or not. */
export function attestPlan(authDir: string, harness: PlanHarness, route: PlanRoute): void {
  const { [harness]: _given, ...others } = wordsSaid(authDir, route.provider);
  writeWords(authDir, route.provider, { ...others, [wordKey(harness, route)]: routePrint(route) });
}
export const unattestPlan = (authDir: string, provider: string): void =>
  rmSync(pathOf(authDir, attestFile(provider)), { force: true });

/** The names of the files as they lie, for the command's status. */
export function planFiles(authDir: string): string[] {
  try {
    return readdirSync(join(authDir, DIR)).filter((f) => f.endsWith(".json") && f !== LAST);
  } catch {
    return [];
  }
}
/** The runs of every standing consent, on any server. */
export const allowedRuns = (authDir: string): PlanRun[] =>
  planFiles(authDir)
    .filter((f) => f.startsWith("@"))
    .flatMap((f) => runsOf(readRow(authDir, f)));
/** The providers the person spoke for. */
export const attestedProviders = (authDir: string): string[] =>
  planFiles(authDir).flatMap((f) => /^subscription-(.+)\.json$/.exec(f)?.[1] ?? []);
/** What stands of the word on a provider: each harness with the home it was given for. */
export const wordsStanding = (authDir: string, provider: string): string[] =>
  Object.keys(wordsSaid(authDir, provider))
    .filter((key) => !homeless(key))
    .map((key) => {
      const [harness, ...home] = key.split(" ");
      const at = home.join(" ");
      return `${harness} at ${at === USUAL ? "its usual home" : at}`;
    });
/** The harnesses whose word names no home and is not in force until given again (#15924). */
export const wordsHomeless = (authDir: string, provider: string): string[] =>
  Object.keys(wordsSaid(authDir, provider)).filter(homeless);

/** Whether any graph has a word at all: without one nothing further is looked up. */
export const planAsked = (authDir: string): boolean =>
  planFiles(authDir).some((f) => f.startsWith("@"));

export function notePlan(authDir: string, note: PlanNote): void {
  try {
    writeRow(authDir, LAST, note);
  } catch {
    /* a note is not worth the call */
  }
}
export const lastPlan = (authDir: string): Record<string, unknown> | null => readRow(authDir, LAST);
