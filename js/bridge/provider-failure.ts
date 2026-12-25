// A failed turn can leave a perfectly live socket (#15091). Only the channel's own
// invitations and the launch basis can be refused, never addresses from model text.
import { apiBase } from "../shared/api/door.ts";
import type { Frame } from "../shared/channel.ts";
import { OPENCODE_CLIENT } from "../shared/clients.ts";
import { LIMIT_MS, providerInvite, RATE_LIMIT } from "../shared/provider-limit.ts";
import { scoped } from "../shared/scope.ts";
import { harnessName } from "./client.ts";
import { H } from "./holdstate.ts";
import { refuseCall } from "./orchestra-refuse-post.ts";
import { launchPairOf } from "./spawned-for.ts";
import { publishedStatus, publishStatus } from "./status.ts";
import { log } from "./streams.ts";
import { bearer, state } from "./transport.ts";

type Call = { realm: string; room: string; invite: number };
const S = scoped(() => ({
  calls: new Map<string, Call>(),
  sent: new Map<string, Promise<boolean>>(),
  returned: new WeakSet<Frame>(),
  until: 0,
  first: true,
  previous: "",
  line: "",
  timer: undefined as ReturnType<typeof setTimeout> | undefined,
  publishing: Promise.resolve(),
}));

async function post(c: Call): Promise<boolean> {
  const url = H.currentUrl;
  if (!url) return false;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise<void>((resolve) => setTimeout(resolve, attempt * 1000).unref());
    const token = bearer();
    if (!token || H.currentUrl !== url) return false;
    const { fate } = await refuseCall(apiBase(url), token)(c.realm, c.room, c.invite, RATE_LIMIT);
    if (fate !== "unreached") return fate === "told";
  }
  return false;
}

const keyOf = (c: Call) => JSON.stringify([c.realm, c.room, c.invite]);

function refuse(key: string, c: Call): Promise<boolean> {
  const existing = S.sent.get(key);
  if (existing) return existing;
  S.calls.delete(key);
  const result = post(c).catch((e) => {
    log(String(e));
    return false;
  });
  S.sent.set(key, result);
  return result;
}

// Decide before batching. Only a confirmed case entry replaces delivery.
// On failure re-enter the usual stop, seen and seat gates once with the original frame.
export function noteProviderInvite(frame: Frame, resume: () => void): boolean {
  if (
    frame.event_kind !== "room.invite" ||
    harnessName() !== OPENCODE_CLIENT ||
    S.returned.has(frame)
  )
    return false;
  const call = providerInvite(frame);
  if (!call) return false;
  const key = keyOf(call);
  if (S.until <= Date.now()) {
    S.calls.set(key, call);
    return false;
  }
  const seat = H.currentKey;
  void refuse(key, call)
    .then((told) => {
      if (!told && seat && seat === H.currentKey) {
        S.returned.add(frame);
        resume();
      }
    })
    .catch((e) => log(String(e)));
  return true;
}

function status(line: string): void {
  const key = H.currentKey;
  S.publishing = S.publishing
    .then(async () => {
      if (!key || key !== H.currentKey) return;
      if (line) {
        if (!S.line) S.previous = publishedStatus();
        S.line = line;
        const result = await publishStatus(line);
        if (!result.ok) log("provider.rate-limit: status unavailable");
      } else {
        if (S.line && publishedStatus() === S.line) await publishStatus(S.previous);
        S.line = "";
      }
    })
    .catch((e) => log(String(e)));
}

function recover(): void {
  clearTimeout(S.timer);
  S.until = 0;
  S.sent.clear();
  status("");
}

export function providerPulse(p: Record<string, unknown>): void {
  if (harnessName() !== OPENCODE_CLIENT) return;
  if (p.state === "idle" && p.turn_at && !p.limited_until) {
    S.calls.clear();
    S.first = false;
    if (S.until) recover();
    return;
  }
  if (p.state !== "failed" && !p.limited_until) return;
  const until = Number(p.limited_until);
  if (!Number.isFinite(until) || until <= Date.now() || until > Date.now() + LIMIT_MS) return;
  if (S.first && state.standing) {
    const pair = launchPairOf(state.standing);
    if (pair) {
      const call = { realm: state.standing.realm, ...pair };
      S.calls.set(keyOf(call), call);
    }
    S.first = false;
  }
  if (until !== S.until) {
    S.until = until;
    clearTimeout(S.timer);
    S.timer = setTimeout(recover, until - Date.now());
    S.timer.unref?.();
    status(RATE_LIMIT + " → " + new Date(until).toISOString());
  }
  for (const [key, c] of S.calls) void refuse(key, c);
}
