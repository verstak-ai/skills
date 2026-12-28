// Flat NodeView read, observed on API 0.185.4; only adhikarin is executable (#5042).
import { readNode } from "../shared/api/graph.ts";
import type { Run } from "./orchestra-runs.ts";
import { seatRevoked } from "./orchestra-seat-revoked.ts";
import { ORCHESTRA_SESSION_HEADER, ORCHESTRA_SESSION_ID } from "./orchestra-session.ts";

/** The refusals a failed read answers with — the role node's door, the history under the seat
 * revoke check: they decide nothing, the next read answers again (graph @nks/nks-dev, node
 * #14860). The judged calls keep their own passing set (orchestra-judged.ts). */
export const PASSING_READS = new Set(["role_unreadable", "seat_history_unreadable"]);

export async function roleRefusal(
  base: string,
  token: string,
  row: Record<string, unknown>,
  runs: readonly Run[] = [],
): Promise<string | null> {
  const seq = row.karta;
  if (!Number.isSafeInteger(seq) || Number(seq) <= 0 || typeof row.realm !== "string")
    return "role_unverified";
  try {
    const res = await readNode(base, Number(seq), {
      headers: {
        authorization: `Bearer ${token}`,
        "x-nks-realm": row.realm,
        [ORCHESTRA_SESSION_HEADER]: ORCHESTRA_SESSION_ID,
      },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return "role_unreadable";
    const node = await res.json();
    if (!node || node.seq !== seq) return "role_unverified";
    if (node.node_type !== "karta") return "role_not_karta";
    if (node.is_active !== true) return "role_inactive";
    if (node.manifested_as === "adhikarin") {
      if (typeof row.room !== "string" || !Number.isSafeInteger(row.invite))
        return "seat_role_unverified";
      const dormant = row.dormant as { karta?: unknown } | undefined;
      return seatRevoked(
        base,
        token,
        { realm: String(row.realm), room: row.room },
        Number(row.invite),
        typeof dormant?.karta === "string" ? dormant.karta : undefined,
        runs,
      );
    }
    if (node.manifested_as === "svatantra") return "human_role_not_executable";
    if (node.manifested_as === "pratibimba" || node.manifested_as === "agantuka")
      return "role_not_executable";
    return "role_kind_unknown";
  } catch {
    return "role_unreadable";
  }
}
