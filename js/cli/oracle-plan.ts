// `oracle-plan`: the person's consent to local planning of oracle calls and their word that a model
// provider is paid by a subscription (graph @nks/nks-dev, nodes #15812, #15838) — written and
// withdrawn, never guessed.
import { type PlanRoute, routePrint } from "../bridge/oracle-plan-adapter.ts";
import { PLAN_ADAPTERS } from "../bridge/oracle-plan-adapters.ts";
import {
  allowedRuns,
  attestedProviders,
  attestPlan,
  grantPlan,
  isPlanGraph,
  isPlanModel,
  isPlanProvider,
  lastPlan,
  PLAN_HARNESSES,
  planFiles,
  type PlanHarness,
  revokePlan,
  unattestPlan,
  wordsHomeless,
  wordsStanding,
} from "../bridge/oracle-plan-consent.ts";
import { BUSY, inPlanSlot } from "../bridge/oracle-plan-run.ts";
import { selectedServer } from "../shared/server-choice.ts";
import { authDirFromEnv } from "../shared/standings.ts";

const USAGE = `oracle-plan status
oracle-plan allow @owner/slug --harness <${PLAN_HARNESSES.join("|")}> --model <name> [--server <url>]
    the model: provider/model for opencode, dsh and pi, the bare model for codex and claude;
    #effort may follow. Repeat for another harness: each keeps its own model
oracle-plan revoke @owner/slug
oracle-plan attest <provider>     shows how each harness here is connected to the provider
oracle-plan attest <provider> --harness <name>     that harness's connection, as it is now, is paid by
    a subscription and not by use; a changed way or address, or another home of the harness, needs
    a word of its own
oracle-plan unattest <provider>
  --auth-dir <dir>
`;
const PROBE_MS = 15_000;

/** Words instead of a connection — the harness is here and cannot plan just now. */
type Routes = Map<PlanHarness, PlanRoute | string>;
/** How the harnesses of this machine reach the provider. */
async function routesTo(provider: string): Promise<Routes | typeof BUSY> {
  const bounds = { ms: PROBE_MS, signal: new AbortController().signal, allowed: () => true };
  const got = await inPlanSlot(bounds, async (shell) =>
    Promise.all(PLAN_HARNESSES.map((h) => PLAN_ADAPTERS[h].route(provider, shell))),
  );
  if (got === BUSY) return BUSY;
  const routes: Routes = new Map();
  got?.forEach((route, i) => route && routes.set(PLAN_HARNESSES[i], route));
  return routes;
}

const shown = (r: PlanRoute | string): string =>
  typeof r === "string"
    ? r
    : routePrint(r) +
      (r.home ? `, home ${r.home}` : "") +
      (r.subscription ? " (a subscription is seen, no word needed)" : "");

/** The standing words by file; one written in a form no longer read is not called standing (#15897). */
function standing(authDir: string): string[] {
  const spoken = attestedProviders(authDir).map((p) => {
    const words = wordsStanding(authDir, p);
    const lost = wordsHomeless(authDir, p);
    if (lost.length || !words.length)
      words.push(
        `${lost.length ? `${lost.join(", ")} ` : ""}not in force, give the word again: oracle-plan attest ${p}`,
      );
    return `subscription-${p}: ${words.join("; ")}`;
  });
  const graphs = planFiles(authDir).filter((f) => f.startsWith("@"));
  return [...graphs.map((f) => f.replace(/\.json$/, "").replace("+", "/")), ...spoken];
}

/** A provider's word goes with the last consent that uses the provider (#15838). */
function dropIdleWords(authDir: string): void {
  const used = allowedRuns(authDir).map((r) => PLAN_ADAPTERS[r.harness].provider(r.model));
  for (const p of attestedProviders(authDir)) if (!used.includes(p)) unattestPlan(authDir, p);
}

export async function runOraclePlan(argv: string[]): Promise<void> {
  const flags = new Map<string, string>();
  const words: string[] = [];
  for (let i = 0; i < argv.length; i++)
    if (argv[i].startsWith("--")) flags.set(argv[i].slice(2), argv[++i] ?? "");
    else words.push(argv[i]);
  const [action = "status", subject = ""] = words;
  const authDir = flags.get("auth-dir") || authDirFromEnv();
  const harness = PLAN_HARNESSES.find((h) => h === flags.get("harness"));
  const refuse = (why: string): void => {
    process.stderr.write(`${why}\n${USAGE}`);
    process.exitCode = 2;
  };
  // Typed at a terminal, the command is the person's own word; an agent's shell runs on pipes and
  // gives none. The limit: a pseudo-terminal (`script`) passes for a person — the check keeps an
  // agent's plain shell out, not a deliberate one. Withdrawing is open to anyone (#15812).
  const terminal = !!process.stdin.isTTY && !!process.stdout.isTTY;
  if ((action === "allow" || action === "attest") && !terminal)
    return refuse(`${action}: the person's consent is given at a terminal`);
  if (action === "attest" || action === "unattest") {
    if (!isPlanProvider(subject)) return refuse(`${action} names a model provider`);
    if (action === "unattest") unattestPlan(authDir, subject);
    else {
      const routes = await routesTo(subject);
      if (routes === BUSY) return refuse("a plan is being made right now, try again");
      if (!routes.size) return refuse(`${subject}: no harness here is connected to it`);
      for (const [name, r] of routes) process.stdout.write(`${name}: ${shown(r)}\n`);
      if (flags.has("harness")) {
        const route = harness && routes.get(harness);
        if (!route) return refuse(`${flags.get("harness")}: not connected to ${subject}`);
        if (typeof route === "string") return refuse(`${harness}: ${route}`);
        if (!route.subscription) attestPlan(authDir, harness, route);
      }
    }
  } else if (action === "allow" || action === "revoke") {
    if (!isPlanGraph(subject)) return refuse("a project graph is named @owner/slug");
    if (action === "revoke") {
      revokePlan(authDir, subject);
      dropIdleWords(authDir);
    } else {
      const model = flags.get("model");
      if (!harness) return refuse(`--harness is one of ${PLAN_HARNESSES.join(", ")}`);
      if (!isPlanModel(model) || PLAN_ADAPTERS[harness].provider(model) === null)
        return refuse("--model names the model the text goes to");
      const server = flags.get("server") || selectedServer(authDir).url;
      grantPlan(authDir, server, subject, { harness, model });
    }
  } else if (action !== "status") return refuse(`${action}: unknown`);
  process.stdout.write(`${standing(authDir).join("\n") || "none"}\n`);
  const last = lastPlan(authDir);
  if (last)
    process.stdout.write(
      `last: ${String(last.at)} ${String(last.realm)} ${String(last.harness ?? "not planned")} — ${String(last.why)}, ${String(last.ms)} ms\n`,
    );
}
