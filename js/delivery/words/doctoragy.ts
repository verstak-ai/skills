// doctor's words about Antigravity and about a thin bridge older than the daemon (AGY): the
// bridge entry in mcp_config.json, the delivery plugin's hooks, skills; the thin bridge's lag line.
import type { Lang } from "../lang.ts";
import { BRIDGE_NAME } from "../product.ts";

export interface AgyWords {
  none: (dir: string) => string;
  entry: (name: string, file: string, cmd: string, args: string) => string;
  noEntry: (file: string) => string;
  noConfig: (file: string) => string;
  unreadable: (file: string) => string;
  hooks: (file: string, events: string, script: boolean) => string;
  noHooks: (dir: string) => string;
  skills: (dir: string, n: number) => string;
  noSkills: (dir: string) => string;
  /** A session's thin bridge older than the daemon: doctor. */
  thinBehind: (pid: number, build: string, daemon: string, harness: string) => string;
  /** The same as a line in this session's tool answer; it carries the delivery-behind mark. */
  thinNotice: (build: string, daemon: string) => string;
}

export const AGY: Readonly<Record<Lang, AgyWords>> = {
  en: {
    none: (dir) => `Antigravity: not installed (no ${dir})`,
    entry: (name, file, cmd, args) =>
      `Antigravity: bridge entry «${name}» in ${file} → ${cmd} ${args}`,
    noEntry: (file) =>
      `Antigravity: no bridge entry in ${file} — the agy agent gets no graph tools`,
    noConfig: (file) => `Antigravity: no ${file} — the agy agent gets no graph tools`,
    unreadable: (file) => `Antigravity: ${file} is unreadable`,
    hooks: (file, events, script) =>
      `Antigravity: delivery plugin hooks ${file} — ${events}${script ? "" : "; NO hook.mjs beside it — the hook will not run"}`,
    noHooks: (dir) =>
      `Antigravity: no delivery plugin hooks under ${dir} — usage and stop confirmation do not reach the daemon`,
    skills: (dir, n) => `Antigravity: skills ${dir} — ${n}`,
    noSkills: (dir) => `Antigravity: no skills (${dir})`,
    thinBehind: (pid, build, daemon, harness) =>
      `  thin bridge pid ${pid}${harness ? ` (${harness})` : ""}: build ${build} is older than the daemon ${daemon} — the session speaks old code; restart it in the harness`,
    thinNotice: (build, daemon) =>
      `[${BRIDGE_NAME}] DELIVERY BEHIND: this session's bridge ${build} is older than the machine's daemon ${daemon} — the session speaks old code. TELL THE HUMAN: restart this harness session.`,
  },
};
