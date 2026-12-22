// Outgoing surface of the local oracle engine under show_refs=false (#13536): every string of the
// result, the error and the `_meta` telemetry goes through sanitizeMediatorProse on every path,
// except identifier fields (ENGINE_ID_FIELDS) and NodeRef objects {realm, seq}, which stay intact.
import { sanitizeMediatorProse } from "../delivery/index.ts";

/** Identifier fields of RunResult, TraceEvent and the telemetry (oracle-engine-api.d.mts); any key ending Id/Ids/_id too. */
export const ENGINE_ID_FIELDS: ReadonlySet<string> = new Set([
  "id",
  "realm",
  "target",
  "newTarget",
  "existingTarget",
  "source",
  "newSource",
  "existingSource",
  "model",
  "models",
  "tool",
  "kind",
  "route",
  "phase",
  "maturity",
  "stage",
  "op",
  "code",
  "severity",
  "version",
  "edgeVersion",
  "edgeType",
  "edgeTypes",
  "arrowType",
  "relation",
  "nodeType",
  "locus",
  "origin",
  "axis",
  "partKind",
  "sourceKind",
  "rule",
  "detectorCode",
  "targetRole",
  "stewardKarta",
  "intentCluster",
  "intent_cluster",
  "fallbackCluster",
  "idempotencyKey",
  "questionKey",
  "lineage",
  "changeAuthorLineage",
  "tactsExecuted",
  "standing",
  "room",
  "handle",
  "posedTo",
  "views",
]);
const ID_SUFFIX_RE = /(?:Id|Ids|_id)$/;

const isId = (key: string | undefined): boolean =>
  !!key && (ENGINE_ID_FIELDS.has(key) || ID_SUFFIX_RE.test(key));
const isNodeRef = (v: object): boolean =>
  typeof (v as { seq?: unknown }).seq === "number" &&
  typeof (v as { realm?: unknown }).realm === "string";

function walk(v: unknown, key: string | undefined): unknown {
  if (typeof v === "string") return isId(key) ? v : sanitizeMediatorProse(v, false);
  if (Array.isArray(v)) return v.map((x) => walk(x, key));
  if (!v || typeof v !== "object" || isNodeRef(v)) return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
}

export const engineSurfaceStructured = <T>(value: T, showRefs: boolean): T =>
  showRefs ? value : (walk(value, undefined) as T);
