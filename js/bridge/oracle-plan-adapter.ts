// The seam between the planner's core and a harness (graph @nks/nks-dev, node #15812): the core makes
// one prompt and takes one text; an adapter knows only its harness. It neither reads nor mends the
// answer and hears nothing of the graph, the consent or the bridge's token.
import { type PlanShell } from "./oracle-plan-run.ts";

/** How a model provider is connected in a harness of this machine (#15838). */
export interface PlanRoute {
  provider: string;
  /** The way of connecting, in the harness's own word: oauth, key, chatgpt… */
  via: string;
  /** Where the text goes; "default" — the provider's own address. */
  endpoint: string;
  /** The harness itself shows a sign-in by subscription. */
  subscription: boolean;
}

export interface PlanAdapter {
  /** The provider a model's name points at; null — this harness cannot read the name. */
  provider: (model: string) => string | null;
  /** Asks no model: is the harness here and how is the provider connected; null — it cannot plan. */
  route: (provider: string, shell: PlanShell) => Promise<PlanRoute | null>;
  /** One prompt, one text; null — no whole answer. */
  ask: (model: string, prompt: string, shell: PlanShell) => Promise<string | null>;
}

/** What the person's word about a provider is tied to: another way or address is another word. */
export const routePrint = (r: PlanRoute): string => `${r.provider} ${r.via} ${r.endpoint}`;

export interface ModelName {
  provider: string;
  id: string;
  effort: string | null;
}

/** `provider/model`, with `#effort` when the person named one. */
export function modelName(model: string): ModelName | null {
  const m = /^([\w.-]+)\/([^#]+)(?:#([\w-]+))?$/.exec(model);
  return m ? { provider: m[1], id: m[2], effort: m[3] ?? null } : null;
}

/** `model` or `model#effort` of a harness with one provider. */
export function bareModel(model: string): Omit<ModelName, "provider"> | null {
  const m = /^([^#/]+)(?:#([\w-]+))?$/.exec(model);
  return m ? { id: m[1], effort: m[2] ?? null } : null;
}

export function parsed(text: string | null): unknown {
  try {
    return text === null ? null : (JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}
