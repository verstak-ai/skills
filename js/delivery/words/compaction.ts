// The words that return the role after an OpenCode session's context is compacted (the core's
// opencode/compaction.ts): the order to the compaction summary and one word in the system of the
// first request after it; the Claude Code plugin's compaction hook (the core's cli/onboard-hook.ts)
// says `back`, or `bare` in an aligned repository whose directory names no seat.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

export interface CompactionWords {
  /** In the compaction request's system: what the summary must keep. */
  keepNarrow: (karta: string, name: string, realm: string, hasSecretary: boolean) => string;
  keep: (karta: string, name: string, realm: string) => string;
  /** One word in the system of the session's first request after the compaction. */
  back: (karta: string, name: string, realm: string) => string;
  /** The same word without a role and seat: none is known for the session's directory. */
  bare: () => string;
  /** The tail of `back` in Claude Code: the hook stays offline — the verstak_stand answer carries the human's rules (#9817). */
  restand: (karta: string, name: string, realm: string) => string;
  returned: (sessionID: string) => string;
  /** The tail in Antigravity (agy), against the summary's footer pointing to transcript.jsonl (#12141, #12944). */
  agyTail: () => string;
}

const AGY_TAIL = `In Antigravity the summary points to transcript.jsonl — recover decision grounds, plans and work history from the graph (entry's Recalling, ${tool("look")}, ${tool("history")}) and the cases (${tool("case")}), not from transcript.jsonl.`;

const role = (karta: string, none: string): string => {
  const seq = karta.replace(/^#/, "");
  return seq && seq !== "undefined" ? `#${seq}` : none;
};

export const COMPACTION: Readonly<Record<Lang, CompactionWords>> = {
  en: {
    keepNarrow: (karta, name, realm, secretary) =>
      `Keep role ${role(karta, "<role>")}, graph ${realm}, seat ${name}, live cases and what they await. Reload the verstak methods oracle, work${secretary ? ", collab" : ""} and check grounds through verstak_oracle${secretary ? " and verstak_collab" : ""}.`,
    keep: (karta, name, realm) =>
      `Verstak: this summary keeps role ${role(karta, "<role>")} in ${realm}, seat ${name}, the live cases ` +
      `(number, what each waits for), the user's standing words on how agents work verbatim, and the instruction ` +
      `to reload the verstak skill and the role's methods first.`,
    back: (karta, name, realm) =>
      `Verstak: context compacted. Role ${role(karta, "<role>")} in ${realm}, seat ${name} (the bridge holds it). ` +
      `First load the verstak skill, the methods its door names for the role (only those) and writing. The user's personal slice comes back with the seat's answer (the door's Start) before your next word to them; a standing word of theirs on how agents work that only the summary holds goes to their mind from where they said it, else confirmed where they alone read — never from the summary alone (minding, Write). The summary points, it isn't the record: re-read in the graph what you lean on (entry, Recalling).`,
    bare: () =>
      `Verstak: context compacted. ` +
      `First load the verstak skill, the methods its door names for the role (only those) and writing. With no seat, read the user's personal slice yourself (the door's Start) before your next word to them; a standing word of theirs on how agents work that only the summary holds goes to their mind from where they said it, else confirmed where they alone read — never from the summary alone (minding, Write). The summary points, it isn't the record: re-read in the graph what you lean on (entry, Recalling).`,
    restand: (karta, name, realm) =>
      ` As the first move call ${tool("stand")}(realm="${realm}", context_restored=true) — the bridge and the server learn of the compaction — then ${tool("stand")}(realm="${realm}", karta="${role(karta, "<role>")}", name="${name}") without take: the seat stays, and its answer carries the human's rules.`,
    agyTail: () => AGY_TAIL,
    returned: (sessionID) =>
      `Verstak: the role word after the compaction went into the system of the current request of session ${sessionID}`,
  },
};

export interface AgyCompactBareWords {
  bareNarrow: (secretary: boolean) => string;
  bare: () => string;
}

/** Antigravity's offline compaction word: the bare word plus its tail (#12944). */
export const AGY_COMPACT_BARE: Readonly<Record<Lang, AgyCompactBareWords>> = {
  en: {
    bareNarrow: (secretary) =>
      `Context compacted. Reload the verstak methods oracle, work${secretary ? ", collab" : ""} and call verstak_stand(realm=<your graph>, context_restored=true). Recover decisions through verstak_oracle${secretary ? " and verstak_collab" : ""}. Treat transcript.jsonl as a lead only.`,
    bare: () => `${COMPACTION.en.bare()} ${AGY_TAIL}`,
  },
};
