// Read-only support diagnosis of the delivery's cover (#9786, #13258, graph @nks/nks-dev).
// Unknown is not the minimum supported version; no finding changes hooks or a stamp.
import { readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

import { AGENTS_BUDGET, CONTRACT_SUPPORT, CONTRACT_WORDS, COVER } from "../delivery/index.ts";
import { readDirectBinding } from "./binding.ts";
import { type CoverKeys, formOf, stampOf } from "./cover.ts";
import { coverBlock, frontMatter, repeatedKeys } from "./coverblock.ts";
import { type Lang, wordsIn } from "./lang.ts";
import { repoRoot } from "./reposigns.ts";

export type CoverContract =
  { kind: "known"; contract: number } | { kind: "foreign" | "missing" | "invalid" | "ambiguous" };

/** The existing block and flat stamp forms are the only sources of a contract number. */
export function contractOf(text: string, cover: CoverKeys = COVER): CoverContract {
  if (stampOf(text, cover) === "foreign") return { kind: "foreign" };
  if (repeatedKeys(text).length) return { kind: "ambiguous" };
  const block = coverBlock(text, cover.root);
  const pairs = frontMatter(text);
  const stamps = Object.values(cover.forms).flatMap((f) => {
    const re = f.contractStamp ?? f.stamp;
    return [...text.matchAll(new RegExp(re.source, `${re.flags.replace("g", "")}g`))].map(
      (m) => m[1],
    );
  });
  if (pairs) {
    const form = formOf(pairs, cover);
    const count = Object.values(cover.forms).filter(
      (f) => pairs.has(f.graph) || pairs.has(f.role),
    ).length;
    if (("why" in form && count > 1) || (block && count > 0)) return { kind: "ambiguous" };
  }
  const values = [...(block?.has("contract") ? [block.get("contract")] : []), ...stamps];
  if (!values.length) return { kind: "missing" };
  if (values.length > 1) return { kind: "ambiguous" };
  const value = values[0] ?? "";
  const n = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(n)
    ? { kind: "known", contract: n }
    : { kind: "invalid" };
}

/** One warning at an explicit entry, never from per-tool or frame handlers. */
export function contractWarning(c: CoverContract, lang?: Lang): string | null {
  return c.kind === "known" && c.contract < CONTRACT_SUPPORT.minimum
    ? wordsIn(CONTRACT_WORDS, lang).unsupported(c.contract)
    : null;
}

export function repoContractWarning(dir: string, lang?: Lang): string | null {
  if (readDirectBinding(dir)) return null;
  const root = repoRoot(dir);
  if (!root || readDirectBinding(root)) return null;
  try {
    return contractWarning(contractOf(readFileSync(join(root, COVER.file), "utf8")), lang);
  } catch {
    return null;
  }
}

export function agentsBudgetWarning(bytes: number, lang?: Lang): string | null {
  return bytes > AGENTS_BUDGET.warnBytes
    ? wordsIn(CONTRACT_WORDS, lang).agentsOversize(
        bytes,
        AGENTS_BUDGET.maxBytes,
        AGENTS_BUDGET.warnBytes,
      )
    : null;
}

export function repoAgentsBudgetWarning(
  dir: string,
  lang?: Lang,
  boundRoot?: string,
): string | null {
  const roots = [boundRoot, repoRoot(dir)].filter(
    (d): d is string => typeof d === "string" && d.length > 0,
  );
  const candidates = [dir, ...roots].filter(
    (d): d is string => typeof d === "string" && d.length > 0,
  );
  const canon = (p: string): string => {
    try {
      return realpathSync(p);
    } catch {
      return resolve(p);
    }
  };
  for (const top of roots) {
    const absTop = canon(top);
    let cur = canon(dir);
    while (cur !== absTop) {
      const parent = dirname(cur);
      if (parent === cur) break;
      const rel = relative(absTop, cur);
      if (!rel || rel.startsWith("..") || isAbsolute(rel)) break;
      candidates.push(cur);
      cur = parent;
    }
  }
  const seenFiles = new Set<string>();
  let totalBytes = 0;
  let maxBytes = 0;
  for (const d of candidates) {
    try {
      const realFile = realpathSync(join(d, COVER.file));
      if (seenFiles.has(realFile)) continue;
      const st = statSync(realFile);
      if (!st.isFile()) continue;
      seenFiles.add(realFile);
      totalBytes += st.size;
      if (st.size > maxBytes) maxBytes = st.size;
    } catch {
      /* candidate has no AGENTS.md */
    }
  }
  return seenFiles.size > 0 ? agentsBudgetWarning(Math.max(maxBytes, totalBytes), lang) : null;
}
