// The seam between the planner's core and a harness (graph @nks/nks-dev, node #15812): the core makes
// one prompt and takes one text; an adapter knows only its harness. It neither reads nor mends the
// answer and hears nothing of the graph, the consent or the bridge's token.
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { envOf } from "../shared/scope.ts";
import { type PlanShell } from "./oracle-plan-run.ts";

/** How a model provider is connected in a harness of this machine (#15838). */
export interface PlanRoute {
  provider: string;
  /** The harness's own home when it is not the usual one: each home has its own sign-ins (#15898). */
  home: string | null;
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
  /**
   * Asks no model: is the harness here and how is the provider connected; null — it cannot plan,
   * words — it is here and cannot plan just now, and why.
   */
  route: (provider: string, shell: PlanShell) => Promise<PlanRoute | string | null>;
  /** One prompt, one text; null — no whole answer. */
  ask: (model: string, prompt: string, shell: PlanShell) => Promise<string | null>;
}

/** What the person's word about a provider is tied to: another way or address is another word. */
export const routePrint = (r: PlanRoute): string => `${r.provider} ${r.via} ${r.endpoint}`;

/** A harness's home: where it is, and its name for the person's word when it is not the usual one. */
export function harnessHome(
  variable: string,
  ...usual: string[]
): { dir: string; named: string | null } {
  const own = join(homedir(), ...usual);
  const dir = resolve(envOf(variable) || own);
  return { dir, named: dir === own ? null : dir };
}

/**
 * A launch is killed at its deadline, and a harness killed between a token's refresh and its record
 * leaves the person signed out (#15896). So none starts on a sign-in that may be refreshed under it.
 * Codex 0.180.0 refreshes at less than five minutes left (observed); the margin is twice that.
 */
const LOGIN_LEFT_MS = 10 * 60_000;
/**
 * Why the sign-in is not to be touched now; null — it outlives the launch. `until` — ms of its end.
 * An end nobody can read is not an end that is near: using the harness once does not mend it (#15923).
 */
export function loginDue(until: unknown): string | null {
  if (typeof until !== "number" || !Number.isFinite(until))
    return "when its sign-in ends cannot be read in its home, so it is left alone";
  return until - Date.now() > LOGIN_LEFT_MS
    ? null
    : "its sign-in is due for a refresh, use the harness itself once";
}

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
