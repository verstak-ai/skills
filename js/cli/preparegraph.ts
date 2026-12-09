// Graph lookup and optional holon/steward creation for `prepare` (graph @nks/nks-dev,
// nodes #9325, #12885): resolves existing holon (by repository or subpath) and steward role,
// and under --ensure creates missing holon/subholon and single adhikarin steward role.
import { CFG, readArgs, setConfig } from "../bridge/config.ts";
import { PRODUCT, tool } from "../delivery/index.ts";
import { mcpSession } from "../shared/mcpsession.ts";
import { keyFor } from "./stopapi.ts";

const single = (text: string, type: string): string | null => {
  const ids = [
    ...new Set([...text.matchAll(new RegExp(`\\(#(\\d+), ${type}\\b`, "g"))].map((m) => m[1])),
  ];
  return ids.length === 1 ? (ids[0] as string) : null;
};

const createdSeq = (text: string): string | null => /\(#(\d+)\)/.exec(text)?.[1] ?? null;

export interface Derived {
  holon?: string;
  agent_role?: string;
}

export interface GraphQuery {
  graph: string;
  repository?: string | null;
  subpath?: string;
  holon?: string;
  parentHolon?: string;
  parentRole?: string;
  ensure?: boolean;
  title?: string;
}

export async function fromGraph(
  graphOrQuery: string | GraphQuery,
  repositoryArg?: string,
  holonArg?: string,
): Promise<Derived> {
  const q: GraphQuery =
    typeof graphOrQuery === "string"
      ? { graph: graphOrQuery, repository: repositoryArg, holon: holonArg }
      : graphOrQuery;
  try {
    setConfig(readArgs([]));
    const key = await keyFor(CFG.serverUrl);
    if (!("token" in key)) return {};
    const s = mcpSession(CFG.serverUrl, key.token, "prepare");
    try {
      await s.open();
      const search = (args: Record<string, string>) =>
        s.call(tool("search"), { realm: q.graph, q: "", ...args });
      let found = q.holon;
      if (!found && q.subpath) {
        // `;` is AND across keys in NKS attrs_filter; `parent_repository` keeps `repository:<repo>` unique on the root holon.
        const filter = q.repository
          ? `parent_repository:${q.repository};subpath:${q.subpath}`
          : `subpath:${q.subpath}`;
        found =
          single(await search({ node_type: "holon", attrs_filter: filter }), "holon") ?? undefined;
      }
      if (!found && !q.subpath && q.repository) {
        found =
          single(
            await search({ node_type: "holon", attrs_filter: `repository:${q.repository}` }),
            "holon",
          ) ?? undefined;
      }
      if (!found && q.ensure) {
        const title = (q.title || q.subpath || q.repository || "workspace").slice(0, 48);
        const attrs: Record<string, string> = {};
        if (q.subpath) {
          attrs.subpath = q.subpath;
          if (q.repository) attrs.parent_repository = q.repository;
        } else if (q.repository) {
          attrs.repository = q.repository;
        }
        const created = await s.call(tool("add_holon"), {
          realm: q.graph,
          name: `📦 ${title}`,
          description: q.subpath
            ? `Workspace subholon (${q.subpath})${q.repository ? ` in ${q.repository}` : ""}.`
            : q.repository
              ? `Workspace holon for repository ${q.repository}.`
              : `Workspace holon for folder ${title}.`,
          epistemic_mode: "pratyakshita",
          ontic_mode: "vartamana",
          volitive_mode: "adhimoksha",
          ...(Object.keys(attrs).length ? { attrs } : {}),
          ...(q.parentHolon
            ? {
                arrows: [
                  {
                    arrow_type: "contains",
                    direction: "from",
                    target: `#${q.parentHolon}`,
                    volitive_mode: "adhimoksha",
                    sense: "Enclosing holon contains workspace subholon",
                  },
                ],
              }
            : {}),
          reasoning: "Ensure workspace holon during prepare --ensure",
        });
        found = createdSeq(created) ?? undefined;
      }
      if (!found) return {};
      let role =
        single(await search({ node_type: "karta", steward_of: found }), "karta") ?? undefined;
      if (!role && q.ensure) {
        const title = (q.title || q.subpath || q.repository || "workspace").slice(0, 40);
        const arrows: Record<string, unknown>[] = [
          {
            arrow_type: "steward",
            target: `#${found}`,
            volitive_mode: "adhimoksha",
            sense: "Stewards this workspace holon and its reality validation kriyas",
          },
        ];
        if (q.parentRole) {
          arrows.push({
            arrow_type: "group",
            target: `#${q.parentRole}`,
            volitive_mode: "adhimoksha",
            sense: "Sub-steward role within enclosing workspace role",
          });
        }
        const createdRole = await s.call(tool("add_karta"), {
          realm: q.graph,
          name: `🤖 ${title} Steward`,
          motivation: `Steward of workspace holon #${found}: maintains code-graph alignment and slice:reality validation.`,
          manifested_as: "adhikarin",
          epistemic_mode: "pratyakshita",
          ontic_mode: "vartamana",
          volitive_mode: "adhimoksha",
          attrs: { skills: `${PRODUCT},writing,reconcile` },
          arrows,
          reasoning: "Ensure single workspace steward role during prepare --ensure",
        });
        role = createdSeq(createdRole) ?? undefined;
      }
      return { ...(q.holon ? {} : { holon: found }), ...(role ? { agent_role: role } : {}) };
    } finally {
      await s.close();
    }
  } catch {
    return {};
  }
}
