// Automagic migration directive from workspace REALITY.md into the ways of verification of the
// attached holon (graph @nks/nks-dev, node #12925; the mark — #14574): emitted on steward stand when
// REALITY.md exists on disk while the holon still holds zero active ways of verification — a kriya
// `slice:agents` with `stage:verify`, or one under the former mark `slice:reality`.
import { existsSync } from "node:fs";
import { join } from "node:path";

import { REALITY_MIGRATE, tool } from "../delivery/index.ts";
import { INACTIVE } from "./agentstore.ts";
import { words } from "./lang.ts";
import type { MindCall } from "./mindslice.ts";
import { scoped } from "./scope.ts";

const KRIYA_ROW = /\(#(\d+),\s*kriya,\s*([^)]+)\)/;

const C = scoped(() => ({ populated: new Map<string, number>() }));

export function forgetRealityMigrateCache(): void {
  C.populated.clear();
}

const PAGE = 50;
const MAX_OFFSET = 500;

/** The filters of a holon's ways of verification: the current mark first, then the former one. */
export const VERIFY_FILTERS: readonly string[] = ["slice:agents;stage:verify", "slice:reality"];

export async function realityMigrationSlice(
  call: MindCall,
  o: { realm: string; holon: string; role: string; dirs: readonly string[]; narrow?: boolean },
): Promise<string | null> {
  const target = o.realm.trim();
  const holon = o.holon.trim().replace(/^#/, "");
  const role = o.role.trim().replace(/^#/, "");
  if (!target || !holon || !role) return null;
  const hasRealityFile = o.dirs.some((d) => !!d && existsSync(join(d, "REALITY.md")));
  if (!hasRealityFile) return null;
  const key = `${target}#${holon}`;
  const exp = C.populated.get(key);
  if (exp && Date.now() < exp) return null;
  try {
    for (const filter of VERIFY_FILTERS) {
      let populated = false;
      for (let offset = 0; ;) {
        const found = await call(tool("search"), {
          realm: target,
          q: "",
          node_type: "kriya",
          context_holon: `#${holon}`,
          attrs_filter: filter,
          limit: PAGE,
          ...(offset > 0 ? { offset } : {}),
        });
        if (found.isError) return null;
        let rows = 0;
        for (const line of found.text.split("\n")) {
          const m = KRIYA_ROW.exec(line);
          if (!m?.[1]) continue;
          rows++;
          if (!INACTIVE.test(m[2] ?? "")) {
            populated = true;
            break;
          }
        }
        if (populated) {
          C.populated.set(key, Date.now() + 10 * 60_000);
          return null;
        }
        if (rows < PAGE) break; // no way of verification under this mark
        offset += rows;
        if (offset >= MAX_OFFSET) return null; // unbounded retired history fails closed (#12936)
      }
    }
    return words(REALITY_MIGRATE).notice(target, holon, role, o.narrow);
  } catch {
    return null;
  }
}
