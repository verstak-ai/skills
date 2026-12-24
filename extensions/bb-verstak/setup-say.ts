// The door's answers laid out for a person: the core's words first, the plugin's around them.
import {
  envName,
  homeCore,
  PRODUCT,
  TITLE,
  type Answer,
  type CoreLook,
  type DoorMemory,
  type Lang,
  type LoginState,
  type NodeLook,
  type Outcome,
} from "./door/index.ts";
import { WORDS } from "./setup-words.ts";

/** Where an installation writes, for a release that cannot tell its plan (PLUGIN_OVERVIEW.md). */
const PLACES = [
  `~/.${PRODUCT}-bridge`,
  `~/.local/bin/${PRODUCT} (Windows: %LOCALAPPDATA%\\Programs\\${TITLE.en}\\bin)`,
  "~/.zshenv | ~/.bashrc, ~/.bash_profile | ~/.config/fish/conf.d (Windows: PATH, HKCU\\Environment)",
  `~/.config/opencode/plugins/${PRODUCT}.js, ~/.config/opencode/agents`,
  "~/.claude/agents",
  "~/.agents/skills (~/.gemini/config/skills, ~/.cursor/skills, ~/.codeium/windsurf/skills: links)",
];

const lines = (...parts: Array<string | false | null | undefined>): string => parts.filter(Boolean).join("\n");
const old = (node: NodeLook | undefined): string | null =>
  node?.state === "old" ? `${node.version} (${node.bin})` : null;

/** The plugin's own line of an outcome; what exactly happened is in the core's words before it. */
function headOf(o: Outcome, lang: Lang, itself: boolean): string {
  const w = WORDS[lang];
  switch (o.kind) {
    case "done":
      return `${w.installed}${o.tag ? ` (${o.tag})` : ""}.`;
    case "partial":
      return w.partial;
    case "person":
      return w.person;
    case "network":
      return w.network(o.why ?? codesOf(o), itself);
    case "node":
      return w.noNode(old(o.node), itself);
    default:
      return w.refused(o.why ?? (codesOf(o) || `exit code ${o.exit}`));
  }
}
const codesOf = (o: Outcome): string =>
  o.events.filter((e) => e.event === "failed").map((e) => e.code).join(", ");

export function sayAnswer(a: Answer, lang: Lang, itself: boolean, path: string): string {
  const w = WORDS[lang];
  if (a.kind === "stands") return w.stands(a.version, path);
  if (a.kind === "own_path") return w.ownPath(path);
  // Without the core's words its events are the only account of what was done.
  const told =
    a.words ||
    a.events
      .filter((e) => e.event !== "plan")
      .map((e) => `${e.event} ${e.code}${e.path ? ` ${e.path}` : ""}${e.needs ? ` (${e.needs})` : ""}`)
      .join("\n");
  const laid = a.kind === "done" || a.kind === "partial";
  return lines(
    told,
    a.foreign.length > 0 && `${w.newer}\n${a.foreign.join("\n")}`,
    headOf(a, lang, itself),
    laid && w.undo(homeCore()),
    a.kind === "done" && w.next,
  );
}

export function sayPlan(o: Outcome, lang: Lang): string {
  const w = WORDS[lang];
  if (o.kind === "no_plan") return lines(w.noPlan, ...PLACES.map((p) => `  ${p}`));
  if (o.kind !== "planned") return sayAnswer(o, lang, false, "");
  const parts = o.events.filter((e) => e.event === "plan");
  return lines(
    w.plan(o.tag ?? ""),
    ...parts.map((e) => `  ${w.part[e.code] ?? e.code}: ${e.path ?? "—"}`),
    o.foreign.length > 0 && `${w.newer}\n${o.foreign.join("\n")}`,
    w.undo(homeCore()),
  );
}

export interface Standing {
  core: CoreLook;
  node: NodeLook;
  path: string;
  memory: DoorMemory;
  itself: boolean;
  seats: { bound: number; listening: number };
  login: LoginState | null;
}

export function sayStatus(s: Standing, lang: Lang): string {
  const w = WORDS[lang];
  const { core, node, memory } = s;
  const { outcome: o } = memory;
  const coreWord = {
    absent: () => (memory.seen ? w.status.removed : w.status.absent),
    ready: () => `${core.state === "ready" ? core.version : ""} — ${s.path}`,
    broken: () => `${s.path} ${w.status.broken(core.state === "broken" ? core.why : "")}`,
    unchecked: () => `${s.path} — ${w.status.unchecked}`,
  }[core.state]();
  const nodeWord =
    node.state === "absent"
      ? w.status.noNode
      : `${node.version} — ${node.bin}${node.state === "old" ? ` — ${w.status.old}` : ""}`;
  // A failure the machine has got over by another way is not news.
  const tells = o && (o.kind === "done" || core.state !== "ready" || memory.begun);
  return lines(
    `${w.status.core}: ${coreWord}`,
    `Node: ${nodeWord}`,
    w.status.seats(s.seats.bound, s.seats.listening),
    s.login && `${w.status.login}: ${sayLogin(s.login, lang)}`,
    // Whole, as `setup` said it: this command reads, and the person must not repeat a writing one.
    tells &&
      `\n${w.status.last(new Date(memory.at ?? 0).toLocaleString(lang))}:\n${sayAnswer(o, lang, s.itself, s.path)}`,
  );
}

/** With --json the core gives these two failures as bare codes, without words. */
const LOGIN_WHY: Readonly<Record<Lang, Readonly<Record<string, string>>>> = {
  en: {
    declined: "it was declined, or its page closed.",
    token_refused: `the server refused the personal token. Replace or remove it (~/.${PRODUCT}-bridge/token or ${envName("BRIDGE_TOKEN")}) to sign in through the browser.`,
  },
};

export function sayLogin(s: LoginState, lang: Lang): string {
  const w = WORDS[lang];
  if (s.kind === "done") return s.already ? w.login.already(s.account) : w.login.done(s.account);
  if (s.kind === "failed")
    return w.login.failed(s.newer ? `${w.newer}\n${s.why}` : (LOGIN_WHY[lang][s.why] ?? s.why));
  const device = s.code && w.login.device(s.deviceUrl ?? s.url, s.code);
  return lines(w.login.open(s.url), device || w.login.noDevice, w.login.waits);
}
