// An incomplete tact is loud (graph @nks/nks-dev, node #8202): the graphs a tact did not read
// stand in status, and the role named at `on --notify` gets one channel word per change of
// that set — not one per tact; a set emptied again is a change too. No role named — status only.
// A word that did not go out is said in status and tried again by the next tact.
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import type { OrchestraFlag } from "./orchestra-flag.ts";
import { noteNotified, tactStateOf } from "./orchestra-tact.ts";

/** Sends one word to a role in a graph; null — sent, else why not. */
export type Notify = (realm: string, karta: string, text: string) => Promise<string | null>;

export async function tellFailures(
  authDir: string,
  flag: OrchestraFlag,
  send?: Notify,
  /** The boundary's discovered half: a bare role number may live in one of these graphs. */
  discovered: string[] = [],
): Promise<void> {
  if (!flag.notify) return;
  const state = tactStateOf(authDir);
  const failed = state.failed ?? [];
  const set = [...new Set(failed.map((f) => f.realm))].sort().join(", ");
  // Told per recipient and set: a new role hears the standing failure; an empty set is news
  // only to a recipient told of a failure before.
  const key = `${flag.notify}\n${set}`;
  const told = state.notified ?? "";
  const [whom, was] = told.includes("\n") ? told.split("\n") : ["", ""];
  if (key === told || (!set && !(whom === flag.notify && was))) return;
  const target = /^(?:(@[^#\s]+)#)?(\d+)$/.exec(flag.notify);
  const canonical = (r: string): boolean => /^@[^/\s]+\/[^/\s]+$/.test(r);
  const realm =
    target?.[1] ?? [...flag.realms, ...discovered, ...Object.keys(state.realms)].find(canonical);
  const text = words(ORCHESTRA).notice(failed.map((f) => `${f.realm} (${f.code})`).join(", "));
  let why: string | null = "notify_no_realm";
  if (target && realm) {
    try {
      why = send ? await send(realm, target[2], text) : "notify_unavailable";
    } catch (e) {
      why = (e as Error).message || "notify_failed";
    }
  }
  noteNotified(authDir, why ? { target: flag.notify, why } : { key });
}
