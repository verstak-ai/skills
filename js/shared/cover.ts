// The project cover a root session seats itself by (opencode/rootseat.ts): the binding file or
// the YAML front matter of the cover file in the session's directory (shared/coverblock.ts,
// graph @nks/nks-dev, node #9316).
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { COVER } from "../delivery/patterns/cover.ts";
import { ROOT_SEAT } from "../delivery/words/rootseat.ts";
import { bindingDataToMap, readDirectBinding } from "./binding.ts";
import { type CoverForm, type CoverKeys, formsIn, stampOf } from "./cover-stamp.ts";
import { coverBlock, frontMatter } from "./coverblock.ts";
import { graphOfSlot } from "./graphslot.ts";
import { words } from "./lang.ts";
import { authDirFromEnv } from "./standings.ts";

export { type CoverForm, type CoverKeys, hasCover, stampOf } from "./cover-stamp.ts";
export { frontMatter } from "./coverblock.ts";

/** The seat the cover names, the reason it names none, a foreign delivery's cover, or null — no cover file. */
export type Cover = { realm: string; karta: string } | { why: string } | { foreign: true } | null;
type Seat = { realm: string; karta: string } | { why: string };

/** The flat form the front matter is written in, with its language, or the reason there is none. */
export function formOf(
  pairs: Map<string, string>,
  cover: CoverKeys = COVER,
): { lang: string; form: CoverForm } | { why: string } {
  const W = words(ROOT_SEAT);
  const listed = (keys: string[]): string => keys.map((k) => `'${k}'`).join(", ");
  const found = formsIn(pairs, cover);
  if (found.length > 1)
    return { why: W.manyForms(cover.file, listed(found.map(([, f]) => f.graph))) };
  const [lang, form] = found[0] ?? [];
  const all = [cover.root, ...Object.values(cover.forms).map((f) => f.graph)];
  if (!lang || !form) return { why: W.noForm(cover.file, listed(all)) };
  return { lang, form };
}

const LEAD = /^[\s`'"<]*/;
const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The role reference in a form's quotes: "#N", spaces, the opening quote, the name up to the first closing one. */
const roleRef = (q: readonly [string, string], flags = ""): RegExp =>
  new RegExp(
    `${flags.includes("g") ? "" : "^"}#(\\d+)\\s*${esc(q[0])}[\\s\\S]*?${esc(q[1])}`,
    flags,
  );

const distinct = (re: RegExp, v: string): string[] => [
  ...new Set([...v.matchAll(re)].map((m) => m[1] as string)),
];

/** The graph and the role of the delivery's block: one address and a number. */
export function seatOfBlock(
  block: Map<string, string>,
  cover: CoverKeys = COVER,
  flatKeys = false,
): Seat {
  const W = words(ROOT_SEAT);
  const key = (f: string): string => (flatKeys ? f : `${cover.root}.${f}`);
  const graph = block.get("graph")?.trim();
  if (!graph) return { why: W.noKey(cover.file, key("graph")) };
  if (!/^(?:r\d+|@[\w.-]+\/[\w.-]*\w)$/.test(graph))
    return { why: W.noGraph(cover.file, key("graph")) };
  const role = block.get("agent_role")?.trim();
  if (!role) return { why: W.noKey(cover.file, key("agent_role")) };
  if (!/^\d+$/.test(role)) return { why: W.notNumber(cover.file, key("agent_role")) };
  return { realm: graph, karta: role };
}

/** The graph and the role of a flat cover's slots, or the reason there is no seat. */
export function seatOfPairs(pairs: Map<string, string>, cover: CoverKeys = COVER): Seat {
  const W = words(ROOT_SEAT);
  const of = formOf(pairs, cover);
  if ("why" in of) return of;
  const keys = of.form;
  const graph = pairs.get(keys.graph)?.trim();
  if (!graph) return { why: W.noKey(cover.file, keys.graph) };
  const role = pairs.get(keys.role)?.trim();
  if (!role) return { why: W.noKey(cover.file, keys.role) };

  const g = graphOfSlot(graph.replace(LEAD, ""), keys.graphJoins ?? []);
  if (!g) return { why: W.noGraph(cover.file, keys.graph) };
  if ("many" in g) return { why: W.manyGraphs(cover.file, keys.graph, g.many.join(", ")) };

  const r = role.replace(LEAD, "");
  const roles = distinct(roleRef(keys.roleQuotes, "g"), r);
  if (roles.length > 1)
    return { why: W.manyRoles(cover.file, keys.role, roles.map((n) => `#${n}`).join(", ")) };
  const first = roleRef(keys.roleQuotes).exec(r);
  if (!first)
    return {
      why: W.noRoleRef(cover.file, keys.role, `#N ${keys.roleQuotes[0]}…${keys.roleQuotes[1]}`),
    };

  return { realm: g.realm, karta: first[1] as string };
}

/** The cover of a directory. */
export function readCover(dir: string, cover: CoverKeys = COVER): Cover {
  if (cover.bindingFile) {
    const bound = readDirectBinding(dir, cover, authDirFromEnv());
    if (bound) {
      const file = bound.source === "file" ? cover.bindingFile : "folders.json";
      return seatOfBlock(bound.raw ?? bindingDataToMap(bound.data), { ...cover, file }, true);
    }
  }
  let text: string;
  try {
    text = readFileSync(join(dir, cover.file), "utf8");
  } catch {
    return null;
  }
  if (stampOf(text, cover) === "foreign") return { foreign: true };
  const block = coverBlock(text, cover.root);
  if (block) return seatOfBlock(block, cover);
  const pairs = frontMatter(text);
  if (!pairs) return { why: words(ROOT_SEAT).noFrontmatter(cover.file) };
  return seatOfPairs(pairs, cover);
}
