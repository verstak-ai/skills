// The orchestrator's flag next to the grant and the machine's consent (graph @nks/nks-dev,
// nodes #7507, #7514; case №4050 [85]–[90]). Consent is the human's, not an agent's: either
// the ORCHESTRA variable (envName) in the daemon's own environment, or `orchestra on` typed at a terminal —
// the CLI says so only when its stdin and stdout are a terminal, which an agent's shell tool
// (pipes) is not. The daemon keeps that consent in the flag, takes it at once without a
// restart, and `off` drops it with the flag. A process of the same account can still fake a
// terminal or write the door itself — a bypass, as editing the profile and restarting is.
// No flag at all — the person has not decided, and the daemon lays one with the consent
// `default` (orchestra-default.ts, #14646); on:false is their refusal and stays.
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { envName } from "../delivery/index.ts";
import { seamRunDir } from "../shared/seam-entrance.ts";
import { commitStaged, locked, stagedPath } from "./orchestra-runs-lock.ts";

export const ORCHESTRA_ENV = envName("ORCHESTRA");
/** The consent of the daemon's own environment. */
export const envAdmitted = (): boolean => {
  const v = process.env[ORCHESTRA_ENV]?.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
};

export interface OrchestraFlag {
  on: boolean;
  realms: string[];
  /** Given by `on` typed at a terminal, or by the default; gone with `off`. */
  consent?: { by: "terminal" | "default"; at: string };
  /** The role told of a change of the tact's failed graphs: `<karta>` or `@owner/slug#<karta>`. */
  notify?: string;
}
/** A role to notify as `on --notify` takes it; anything else — refused. */
export const NOTIFY = /^(?:@[^/\s#]+\/[^/\s#]+#)?\d+$/;
const flagFile = (authDir: string): string => join(seamRunDir(authDir), "orchestra.json");

/** The flag as it lies next to the grant; null — none lies (a daemon never wrote one). */
export function readOrchestraFlag(authDir: string): OrchestraFlag | null {
  try {
    const f = JSON.parse(readFileSync(flagFile(authDir), "utf8")) as {
      on?: unknown;
      realms?: unknown;
      consent?: { by?: unknown; at?: unknown } | null;
      notify?: unknown;
    };
    if (f.on !== true && f.on !== false) return null;
    if (!Array.isArray(f.realms) || f.realms.some((x) => typeof x !== "string")) return null;
    const c = f.consent;
    const consent: OrchestraFlag["consent"] =
      f.on && (c?.by === "terminal" || c?.by === "default") && typeof c.at === "string"
        ? { by: c.by, at: c.at }
        : undefined;
    const notify = typeof f.notify === "string" && NOTIFY.test(f.notify) ? f.notify : undefined;
    return {
      on: f.on,
      realms: f.realms as string[],
      ...(consent ? { consent } : {}),
      ...(notify ? { notify } : {}),
    };
  } catch {
    return null;
  }
}

/** The flag's only way to the disk: under its lock the decision lying there is looked at and the new
 * one laid, so that no writer decides over a state another has just changed. It is written whole
 * beside its place and renamed: a writer killed on the way leaves what lay before — an empty file
 * would be a refusal nobody gave. A dead writer's lock is taken over at once, a stopped one's in
 * seconds, and that writer then lays nothing (orchestra-runs-lock.ts). No lock — an error, no
 * writing. `change` answers null to leave all as it is; false — it did. Readers take no lock. */
export function changeOrchestraFlag(
  authDir: string,
  change: (now: OrchestraFlag | null) => OrchestraFlag | null,
): boolean {
  const file = flagFile(authDir);
  return locked(
    file,
    (owned) => {
      const flag = change(readOrchestraFlag(authDir));
      if (!flag) return false;
      const { on, realms, consent, notify } = flag;
      const body = { on, realms, ...(consent ? { consent } : {}), ...(notify ? { notify } : {}) };
      const staged = stagedPath(file, randomUUID());
      try {
        writeFileSync(staged, JSON.stringify(body) + "\n", { mode: 0o600 });
        commitStaged(staged, file, owned);
      } finally {
        rmSync(staged, { force: true });
      }
      return true;
    },
    true,
  );
}

export const writeOrchestraFlag = (authDir: string, flag: OrchestraFlag): void =>
  void changeOrchestraFlag(authDir, () => flag);

/** Whatever lies there, readable or not, is not ours to decide over. */
export const orchestraFlagLies = (authDir: string): boolean => existsSync(flagFile(authDir));

/** The default's flag, laid only where none lies; false — one lay there. */
export const layDefaultFlag = (authDir: string): boolean =>
  changeOrchestraFlag(authDir, () =>
    orchestraFlagLies(authDir)
      ? null
      : { on: true, realms: [], consent: { by: "default", at: new Date().toISOString() } },
  );

/** The machine admits the orchestrator: its environment, or the consent lying in the flag. */
export const orchestraAdmitted = (authDir: string): boolean =>
  envAdmitted() || !!readOrchestraFlag(authDir)?.consent;
