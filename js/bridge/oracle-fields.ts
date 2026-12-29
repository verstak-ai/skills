// The parts of an Oracle call, normalized once before anything is sent (graph @nks/nks-dev,
// node #15557). The harness is asked three questions — intention, text, provenance — while the
// wire to nks-mcp and the local engine keep what / why (#12984): text is what, intention is why.
// A call carries one whole pair, the public one (intention + text) or the former one (what + why);
// both pairs only when they say the same after trim. An empty string is an absent field. Halves
// without a whole pair, a whole pair beside a half of the other and two pairs that differ are
// refused on the spot: nothing leaves the bridge. One exception keeps the former background caller (memory-sync.ts) working: what
// without why takes its purpose from what.
import { type OracleTrigger } from "./oracle-context.ts";

export type OracleFields =
  | { ok: true; what: string; why: string; provenance: string }
  | { ok: false; refusal: "empty" | "partial" | "conflict"; given: string[] };

/** Each pair as [material, purpose]: the public one, then the former one. */
const PAIRS: readonly (readonly [string, string])[] = [
  ["text", "intention"],
  ["what", "why"],
];

const trimmed = (v: unknown): string => String(v ?? "").trim();

/** The pair fields that came non-empty, in the order the harness sees them. */
function given(raw: Record<string, unknown>): string[] {
  return PAIRS.flatMap((pair) => pair).filter((name) => trimmed(raw[name]));
}

export function normalizeOracleFields(
  raw: Record<string, unknown>,
  trigger: OracleTrigger,
): OracleFields {
  const provenance = trimmed(raw.provenance);
  const ok = ([what, why]: string[]): OracleFields => ({
    ok: true,
    what,
    why,
    provenance,
  });
  const whole = PAIRS.map((pair) => pair.map((name) => trimmed(raw[name]))).filter(
    (pair) => pair[0] && pair[1],
  );
  if (whole.length === 2)
    return whole[0].every((v, i) => v === whole[1][i])
      ? ok(whole[0])
      : { ok: false, refusal: "conflict", given: given(raw) };
  const came = given(raw);
  if (whole.length === 1)
    return came.length === 2 ? ok(whole[0]) : { ok: false, refusal: "conflict", given: came };
  if (trigger !== "tool" && came.length === 1 && came[0] === "what")
    return ok([trimmed(raw.what), trimmed(raw.what)]);
  return { ok: false, refusal: came.length ? "partial" : "empty", given: came };
}
