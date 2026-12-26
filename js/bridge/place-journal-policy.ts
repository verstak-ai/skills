// No prose, prompts or unvalidated service fields (#15112, graph @nks/nks-dev).
import type { Observation } from "./place-journal-store.ts";
type Place = {
  address: string;
  role: string;
  realm: string;
  server: string;
  parent: string | null;
};
export function include(p: Place, o: Observation, list: () => Place[]): boolean | null {
  const owner = o.observer.split(":")[0] + ":";
  if (p.server !== o.server || !p.address.startsWith(owner) || (o.role && p.role !== o.role))
    return false;
  const seen = new Set<string>();
  let current = p;
  while (true) {
    if (current.address === o.observer || current.parent === o.observer) return false;
    if (current.parent === "") return true;
    if (!current.parent || seen.has(current.address)) return null;
    seen.add(current.address);
    const matches = list().filter(
      (x) => x.address === current.parent && x.realm === p.realm && x.server === p.server,
    );
    if (matches.length !== 1 || !matches[0]) return null;
    current = matches[0];
  }
}

const branches = new Set(
  "read write orient recall lookup survey woven asserted absence refusal refused settled".split(
    " ",
  ),
);
const reasons = new Set("timeout network http_5xx unreadable cancelled".split(" "));
function refs(value: unknown, realm: string) {
  if (!Array.isArray(value)) return;
  return value
    .slice(0, 100)
    .flatMap((r) =>
      r?.realm === realm && Number.isSafeInteger(r.seq) && r.seq > 0 ? [r.seq] : [],
    );
}
const count = (value: unknown) => (Array.isArray(value) ? value.length : undefined);
const allowed = (value: unknown, options: string[]) =>
  typeof value === "string" && options.includes(value) ? value : undefined;
// Closed values from the service's measurement contract (#15112). Missing is not zero.
const refusals = ["quota", "policy", "shape", "credential"];
export function service(meta: Record<string, unknown> | undefined, realm: string) {
  const branch =
    typeof meta?.branch === "string" && branches.has(meta.branch) ? meta.branch : undefined;
  const reason =
    typeof meta?.reason === "string" && reasons.has(meta.reason) ? meta.reason : undefined;
  const steps =
    typeof meta?.steps === "number" && Number.isSafeInteger(meta.steps) && meta.steps >= 0
      ? meta.steps
      : undefined;
  const m = meta?.measurement as Record<string, unknown> | undefined;
  return {
    branch,
    reason,
    steps,
    measurement: allowed(m?.outcome, ["answered", "refused", "fault", "timeout", "cancelled"]),
    refusal: allowed(m?.refusal, ["none", ...refusals]),
    refusal_category: allowed(meta?.refusal_category, refusals),
    models: count(meta?.models),
    outcomes: count(meta?.outcomes),
    nodes: refs(meta?.nodes, realm),
    cases: refs(meta?.cases, realm),
  };
}
