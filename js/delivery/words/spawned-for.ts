// The launch basis's refusals (SPAWNED_FOR; graph @nks/nks-dev, node #9959): a malformed pair, a
// register that does not echo it, a prompt not proven initial, a seat not proven fresh, a raw
// connect carrying it, a seat not yet rebound, the schema's description, and the words to a seat
// taken or already held by the pair.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";

export interface SpawnedForWords {
  invalid: () => string;
  echo: () => string;
  initial: () => string;
  kept: (seat: string) => string;
  connect: () => string;
  unbound: () => string;
  schema: () => string;
  /** Register confirmed the pair: the session joins the case before any work; with the collab
   * mediator, entering and reading the assignment goes through it in one call. */
  taken: (realm: string, room: string, invite: number, useCollab?: boolean) => string;
  /** Register never confirmed the pair within the bound: this plugin instance stops trying. */
  gaveUp: (tries: number, room: string, invite: number) => string;
  /** The session already stands on a seat for this pair: no second seat, join the case. */
  held: (place: string, realm: string, room: string, invite: number, useCollab?: boolean) => string;
}

export const SPAWNED_FOR: Readonly<Record<Lang, SpawnedForWords>> = {
  en: {
    invalid: () =>
      "Supply realm (rN) and spawned_for with positive safe integers for room and invite. Check for invalid JSON, duplicate keys or conflicting sources. Do not take a seat.",
    echo: () =>
      "Register did not confirm the same spawned_for pair. The launch is not confirmed; do not start work.",
    initial: () =>
      "spawned_for: an empty prior session context did not prove this is the initial prompt. The history is nonempty, unavailable or of an unknown shape; no seat was taken.",
    kept: (seat: string) =>
      `spawned_for: this attempt did not prove seat ${seat} fresh; the previous seat is not revoked. The seat may remain.`,
    connect: () =>
      `Raw channel connect does not accept spawned_for. Use ${tool("stand")}: connect without the field, then register with the pair. No seat was taken.`,
    unbound: () =>
      "spawned_for: the taken seat is not yet bound to this session again after a passing refusal; the bridge retries before the next call. This call did not run; another seat or a call without the pair does not replace it.",
    schema: () =>
      "The launch basis: room is the case number in the graph and invite is the invitation number in that case. Register must confirm the graph and both numbers. On refusal stop; never retry with another name or take.",
    taken: (realm, room, invite, useCollab = false) =>
      useCollab
        ? `You were taken for invitation ${invite} of case ${room} in graph ${realm}: register confirmed the pair. Before any work, enter that case and read its assignment via ${tool("collab")}(realm="${realm}", room="${room}", what="Enter the invited case and read the assignment"); not entered — do not work, and say why.`
        : `You were taken for invitation ${invite} of case ${room} in graph ${realm}: register confirmed the pair. Before any work, join that case — ${tool("case")}(action="join", realm="${realm}", room="${room}") — and read its assignment; not joined — do not work, and say why.`,
    gaveUp: (tries, room, invite) =>
      `spawned_for: register did not confirm invitation ${invite} of case ${room} ${tries} times; this plugin instance stops trying and takes no seat. The launch failed — only a new invitation retries it.`,
    held: (place, realm, room, invite, useCollab = false) =>
      useCollab
        ? `This session already stands on seat ${place} for invitation ${invite} of case ${room}: the pair is confirmed, no second seat is registered. Enter the case and read its assignment via ${tool("collab")}(realm="${realm}", room="${room}", what="Enter the invited case and read the assignment") before any work.`
        : `This session already stands on seat ${place} for invitation ${invite} of case ${room}: the pair is confirmed, no second seat is registered. Join the case — ${tool("case")}(action="join", realm="${realm}", room="${room}") — before any work.`,
  },
};
