// `oracle-plan`: the person's consent to local planning of oracle calls and the attestation of the
// harness's subscription (graph @nks/nks-dev, node #15812) — written and withdrawn, never guessed.
import {
  attestPlan,
  grantPlan,
  isPlanGraph,
  isPlanModel,
  PLAN_HARNESSES,
  planFiles,
  type PlanHarness,
  revokePlan,
  unattestPlan,
} from "../bridge/oracle-plan-consent.ts";
import { selectedServer } from "../shared/server-choice.ts";
import { authDirFromEnv } from "../shared/standings.ts";

const USAGE = `oracle-plan status
oracle-plan allow @owner/slug --model <name> [--harness claude] [--server <url>]
oracle-plan revoke @owner/slug
oracle-plan attest [--harness claude]     the harness runs on a subscription, not on a paid API
oracle-plan unattest [--harness claude]
  --auth-dir <dir>
`;

export function runOraclePlan(argv: string[]): void {
  const flags = new Map<string, string>();
  const words: string[] = [];
  for (let i = 0; i < argv.length; i++)
    if (argv[i].startsWith("--")) flags.set(argv[i].slice(2), argv[++i] ?? "");
    else words.push(argv[i]);
  const [action = "status", graph = ""] = words;
  const authDir = flags.get("auth-dir") || authDirFromEnv();
  const harness = flags.get("harness") ?? "claude";
  const refuse = (why: string): void => {
    process.stderr.write(`${why}\n${USAGE}`);
    process.exitCode = 2;
  };
  if (!PLAN_HARNESSES.some((h) => h === harness)) return refuse(`${harness}: not supported`);
  const known = harness as PlanHarness;
  // Typed at a terminal, the command is the person's own word; an agent's shell runs on pipes and
  // gives none. The limit: a pseudo-terminal (`script`) passes for a person — the check keeps an
  // agent's plain shell out, not a deliberate one. Withdrawing is open to anyone (#15812).
  const terminal = !!process.stdin.isTTY && !!process.stdout.isTTY;
  if ((action === "allow" || action === "attest") && !terminal)
    return refuse(`${action}: the person's consent is given at a terminal`);
  if (action === "attest") attestPlan(authDir, known);
  else if (action === "unattest") unattestPlan(authDir, known);
  else if (action === "allow" || action === "revoke") {
    if (!isPlanGraph(graph)) return refuse("a project graph is named @owner/slug");
    const model = flags.get("model");
    if (action === "revoke") revokePlan(authDir, graph);
    else if (!isPlanModel(model)) return refuse("--model names the model the text goes to");
    else {
      const server = flags.get("server") || selectedServer(authDir).url;
      grantPlan(authDir, { server, realm: graph, harness: known, model });
    }
  } else if (action !== "status") return refuse(`${action}: unknown`);
  const standing = planFiles(authDir).map((f) => f.replace(/\.json$/, "").replace("+", "/"));
  process.stdout.write(`${standing.join("\n") || "none"}\n`);
}
