// The tact's reading half (graph @nks/nks-dev, nodes #5042, #8202; the doors #4951 invites
// and #6010 raised): both queues per realm of the boundary, from the daemon's own cursor
// that lies on disk beside the flag. The doors live under the api BESIDE THE CHANNEL (apiBase
// of shared/channel.ts) — a live probe against nks-api 0.130.12 confirmed: the mcp server url
// does not name them, the channel address does; the daemon hands the base in, discovered from
// its live sessions or the hold records on disk (daemon.ts). The realm's own spelling rides
// the REST path, URL-encoded — every noncanonical spelling of a live place resolves as the api
// reads it (orchestra-scope.ts, #8200) — a live place's graph never vanishes by its record's
// spelling (#8202, word [27] of №1260). A graph that does not resolve or read is that graph's
// failure alone, never an empty composition: it is named, its cursor does not move, its stop
// orders do not go out, and every fully read graph of the same tact is led as usual (#8202).
// Raising and extinguishing act on the reads before the cursors move — orchestra-lead.ts,
// handed in as `act`.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";

import {
  MODEL_HEALTH_HEADER,
  ORCHESTRA,
  ORCHESTRA_HEADER,
  type OrchestraWords,
} from "../delivery/index.ts";
import { type Answer, type Init } from "../shared/api/door.ts";
import { listRealms } from "../shared/api/graph.ts";
import {
  type InviteQueue,
  type RaisedSignal,
  realmInvites,
  realmRaised,
} from "../shared/api/orchestra.ts";
import { words } from "../shared/lang.ts";
import { seamRunDir } from "../shared/seam-entrance.ts";
import { VERSION } from "../shared/version.ts";
import { autoPermitted } from "./orchestra-auto.ts";
import type { TactInvites } from "./orchestra-demands.ts";
import type { OrchestraAnswer } from "./orchestra-door.ts";
import { healthHeader, machineAdmitted } from "./orchestra-health.ts";
import { resolveBoundary, type TactFailure } from "./orchestra-scope.ts";
import { ORCHESTRA_SESSION_HEADER, ORCHESTRA_SESSION_ID } from "./orchestra-session.ts";
import { canonIn, type RealmIndex, realmIndexOf } from "./realmindex.ts";

const w = (): OrchestraWords => words(ORCHESTRA);
/** The raised door's own cap (#6010): ?limit ≤ 200. */
const LIMIT = 200;
const TIMEOUT_MS = 10_000;

/** One realm's take of a tact: what stood in the queue, what the tape said, where it ended. */
export interface TactRead {
  realm: string;
  invites: number;
  inviteResponse: InviteQueue;
  signals: RaisedSignal[];
  cursor: string | null;
}

const cursorsFile = (authDir: string): string =>
  join(seamRunDir(authDir), "orchestra-cursors.json");

interface TactState {
  realms: Record<string, { cursor: string | null; at: string; invites: number; signals: number }>;
  /** The last tact's leading outcomes — raising and extinguishing — as said. */
  lead?: string;
  /** The refused descriptions as the last reading of mind said them: a tact that reads none leaves
   * them (#14681). */
  cards?: string[];
  /** When mind was last read, and how many calls of the last tact hang judged by that reading. */
  read?: string;
  hanging?: number;
  /** The graphs the last tact did not read or lead, with their codes and its time (#8202). */
  failed?: (TactFailure & { at: string })[];
  /** The failure set last told to the notified role (orchestra-notify.ts). */
  notified?: string;
  /** The word to the notified role that did not go out: to whom and why. */
  unsent?: { target: string; why: string };
}
/** What a tact read of the descriptions: `cards`, `read` — only when it did. */
export type Reading = Pick<TactState, "cards" | "read" | "hanging">;
/** The leading half of a tact (orchestra-lead.ts): acts on the reads before the cursors move;
 * a caller gone mid-act stops it before its next launch or stop order (#8202). `hold` — the
 * act did not take the tape in, so its cursors stay where they lay; `held` — the graphs it did
 * not lead, whose cursors stay; `cards` — among `said`, the refused descriptions. `failed` — the graphs the tact did not read: no stop there. */
export type TactAct = (
  reads: TactRead[],
  boundary: string[],
  gone?: { gone: boolean },
  invited?: TactInvites,
  failed?: string[],
) => Promise<{ said: string[]; hold?: boolean; held?: TactFailure[] } & Reading>;
function readTactState(authDir: string): TactState {
  try {
    const f = JSON.parse(readFileSync(cursorsFile(authDir), "utf8")) as TactState;
    if (f && typeof f === "object" && f.realms && typeof f.realms === "object") return f;
  } catch {
    /* none lies yet — the first tact starts from the tape's beginning */
  }
  return { realms: {} };
}
/** The cursors and last outcomes as they lie — status reads them aloud (#8202). */
export function tactStateOf(authDir: string): TactState {
  return readTactState(authDir);
}

/** Tact liveness header for the server (graph @nks/nks-dev, #14921): ASCII ≤256 B, fail-open. */
function orchestraHeader(auto: boolean, host = hostname(), version = VERSION): string {
  const safeHost = host
    .trim()
    .replace(/[^\x21-\x7e]|;/g, "")
    .slice(0, 128);
  return `host=${safeHost};auto=${auto ? 1 : 0};version=${version}`.slice(0, 256);
}

/** One read under the orchestrator identity: the door's answer as its module reads it. */
export async function getJson<T>(
  token: string,
  door: (init: Init) => Promise<Answer<T>>,
  redirect?: "error",
  orchestra?: string,
  health?: string,
): Promise<T> {
  const res = await door({
    headers: {
      authorization: `Bearer ${token}`,
      [ORCHESTRA_SESSION_HEADER]: ORCHESTRA_SESSION_ID,
      ...(orchestra ? { [ORCHESTRA_HEADER]: orchestra } : {}),
      ...(health ? { [MODEL_HEALTH_HEADER]: health } : {}),
    },
    redirect,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** The boundary in full addresses as the api reads its names; the rest named with their codes. */
export function tactBoundary(
  base: string,
  token: string | null,
  realms: string[],
  own: () => Promise<string | null> = async () => null,
): Promise<{ realms: string[]; failed: TactFailure[] }> {
  return resolveBoundary(
    realms,
    () =>
      token
        ? getJson(token, (i) => listRealms(base, { limit: LIMIT }, i))
        : Promise.reject(new Error("no_key")),
    own,
  );
}

/** Keeps beside the cursors the failure set last told to the notified role, or why it was not. */
export function noteNotified(authDir: string, told: { key: string } | TactState["unsent"]): void {
  const state = readTactState(authDir);
  if (told && "key" in told) {
    state.notified = told.key;
    delete state.unsent;
  } else state.unsent = told;
  writeFileSync(cursorsFile(authDir), JSON.stringify(state) + "\n", { mode: 0o600 });
}

/** rN → @owner/slug by the same realm list, read once on first need; unknown or unread — null. */
export function realmCanon(base: string, token: string): (name: string) => Promise<string | null> {
  let index: Promise<RealmIndex | null> | undefined;
  return async (name) => {
    index ??= getJson(token, (i) => listRealms(base, { limit: LIMIT }, i))
      .then((page) => (page ? realmIndexOf(page.items) : null))
      .catch(() => null);
    const got = await index;
    return got ? canonIn(got, name) : null;
  };
}

/** The raised tape of one realm from a cursor — the re-check before an end reads it too. */
export async function readTape(
  base: string,
  token: string,
  realm: string,
  since: string | null,
): Promise<RaisedSignal[]> {
  const page = await getJson(token, (i) => realmRaised(base, realm, { limit: LIMIT, since }, i));
  if (!page) throw new Error("raised: not a list");
  return page.items;
}

/** One realm's both reads; any failure throws — the caller refuses the whole tact. */
async function readRealm(
  base: string,
  token: string,
  realm: string,
  since: string | null,
  liveDir?: string,
  health?: string,
): Promise<TactRead> {
  // The provider probe and each queue read may outlive local consent.
  const auto = !!liveDir && autoPermitted(liveDir);
  const inviteResponse = await getJson(
    token,
    (i) => realmInvites(base, realm, i),
    "error",
    liveDir ? orchestraHeader(auto) : undefined,
    auto && liveDir && health && machineAdmitted(liveDir) ? health : undefined,
  );
  if (!inviteResponse) throw new Error("invites: not a list");
  const raised = await getJson(
    token,
    (i) => realmRaised(base, realm, { limit: LIMIT, since }, i),
    undefined,
    liveDir ? orchestraHeader(autoPermitted(liveDir)) : undefined,
  );
  if (!raised) throw new Error("raised: not a list");
  return {
    realm,
    invites: inviteResponse.items.length,
    inviteResponse,
    signals: raised.items,
    cursor: raised.cursor ?? since ?? null,
  };
}

/** The causes of one tape as the api words them — counts, not prose. */
function causesOf(signals: { cause?: unknown }[]): string {
  const counts = new Map<string, number>();
  for (const s of signals) {
    const cause = typeof s.cause === "string" ? s.cause : "?";
    counts.set(cause, (counts.get(cause) ?? 0) + 1);
  }
  return [...counts].map(([cause, n]) => `${cause} ${n}`).join(", ");
}

/**
 * One tact: every boundary realm's queues from their cursors — names resolved first as the api
 * reads them. The base is the api beside the channel, handed in by the daemon — "" means
 * unknown, and the tact is refused aloud, never guessed from the mcp server url. All reads
 * first, then all writes. A graph that does not resolve or read — or that the act does not
 * lead — is named with its code and keeps its cursor; every other graph passes (#8202).
 */
export async function stepTact(
  authDir: string,
  base: string,
  token: string | null,
  realms: string[],
  gone?: { gone: boolean },
  act?: TactAct,
  dry = false,
  own?: () => Promise<string | null>,
): Promise<OrchestraAnswer> {
  if (!base) return { ok: false, said: w().stepNoApi() };
  const scope = await tactBoundary(base, token, realms, own);
  const failed: TactFailure[] = [...scope.failed];
  const state = readTactState(authDir);
  const reads: TactRead[] = [];
  const auto = !dry && autoPermitted(authDir);
  const liveDir = dry ? undefined : authDir;
  const health =
    token && scope.realms.length && !gone?.gone && auto ? await healthHeader(authDir) : undefined;
  for (const realm of scope.realms) {
    // The caller's refusal was already spoken: a tact that outlives its caller commits
    // nothing — between realms and again before the write, the cursors stay where they lay
    // (#8202; the refusal of a left caller is final, №1317 [19]).
    if (gone?.gone) return { ok: false, said: w().stepGone() };
    try {
      if (!token) throw new Error("no_key");
      reads.push(
        await readRealm(base, token, realm, state.realms[realm]?.cursor ?? null, liveDir, health),
      );
    } catch (e) {
      failed.push({ realm, code: (e as Error).message });
    }
  }
  if (gone?.gone) return { ok: false, said: w().stepGone() };
  const lead: Awaited<ReturnType<TactAct>> =
    act && reads.length
      ? await act(
          reads,
          scope.realms,
          gone,
          {
            base,
            token: token ?? "",
            responses: reads.map((r) => ({ realm: r.realm, body: r.inviteResponse })),
          },
          failed.map((f) => f.realm),
        )
      : { said: [] };
  for (const h of lead.held ?? []) if (!failed.some((f) => f.realm === h.realm)) failed.push(h);
  const failures = failed.map((f) => w().stepReadError(f.realm, f.code));
  if (dry)
    return { ok: !lead.hold && !failed.length, said: [...failures, ...lead.said].join("\n") };
  if (lead.cards) state.cards = lead.cards;
  if (lead.read) state.read = lead.read;
  state.hanging = lead.hanging ?? 0;
  state.lead = lead.said.filter((line) => !lead.cards?.includes(line)).join("; ");
  // Left during the act: what it did stays said for status, the cursors stay where they lay.
  const left = gone?.gone === true;
  const at = new Date().toISOString();
  if (!left && !lead.hold)
    for (const r of reads)
      if (!failed.some((f) => f.realm === r.realm))
        state.realms[r.realm] = {
          cursor: r.cursor,
          at,
          invites: r.invites,
          signals: r.signals.length,
        };
  if (!left) state.failed = failed.map((f) => ({ ...f, at }));
  try {
    mkdirSync(seamRunDir(authDir), { recursive: true, mode: 0o700 });
    writeFileSync(cursorsFile(authDir), JSON.stringify(state) + "\n", { mode: 0o600 });
  } catch (e) {
    return { ok: false, said: w().doorError((e as Error).message) };
  }
  if (left) return { ok: false, said: w().stepGone() };
  const passed = reads.filter((r) => !failed.some((f) => f.realm === r.realm));
  return {
    ok: !failed.length,
    said: [
      ...(passed.length || !failed.length
        ? [
            w().step(
              passed
                .map((r) =>
                  w().tactRealm(r.realm, r.invites, r.signals.length, causesOf(r.signals)),
                )
                .join("; "),
            ),
          ]
        : []),
      ...failures,
      ...(lead.said.length ? [w().lead(lead.said.join("; "))] : []),
    ].join("\n"),
  };
}
