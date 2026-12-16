// Automagic migration directive from workspace REALITY.md into `slice:reality` kriyas
// of the attached holon (graph @nks/nks-dev, node #12925): emitted on steward stand when
// REALITY.md exists on disk while the holon still holds zero active `slice:reality` kriyas.
import { existsSync } from "node:fs";
import { join } from "node:path";

import { REALITY_MIGRATE, tool } from "../delivery/index.ts";
import { words } from "./lang.ts";
import type { MindCall } from "./mindslice.ts";
import { scoped } from "./scope.ts";

const KRIYA_ROW = /\(#(\d+),\s*kriya,\s*([^)]+)\)/;
// Inactive modes: refuted (Bd), past/construct/lost (At/Vk/Ns), deprecated/released (Vi/Vs).
const INACTIVE =
  /\b(?:Bd\/[A-Z][a-z]\/[A-Z][a-z]|[A-Z][a-z]\/(?:At|Vk|Ns)\/[A-Z][a-z]|[A-Z][a-z]\/[A-Z][a-z]\/(?:Vi|Vs))\b/;

const C = scoped(() => ({ populated: new Map<string, number>() }));

export function forgetRealityMigrateCache(): void {
  C.populated.clear();
}

const PAGE = 50;
const MAX_OFFSET = 500;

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
    for (let offset = 0; ;) {
      const found = await call(tool("search"), {
        realm: target,
        q: "",
        node_type: "kriya",
        context_holon: `#${holon}`,
        transitive: false,
        attrs_filter: "slice:reality",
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
          C.populated.set(key, Date.now() + 10 * 60_000);
          return null;
        }
      }
      if (rows < PAGE) break;
      offset += rows;
      if (offset >= MAX_OFFSET) return null;
    }
    return words(REALITY_MIGRATE).notice(target, holon, role, o.narrow);
  } catch {
    return null;
  }
}
