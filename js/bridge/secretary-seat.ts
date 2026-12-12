// Server-screened seat lifecycle under the agent-secretary (#12998, #12999 v3):
// when the session runs with the secretary capability (`collab`), `register` asks the server
// (`secretary: "auto"`) to bind the seat to the user's house secretary seat (`standings.secretary_id`).
// An older server that refuses the `secretary` field triggers one fallback retry without it and
// keeps client-side inbound filtering active; a confirmed server-screened seat bypasses local
// client-side LLM triage because the server routes background frames and `look_up` wakeups to the
// house secretary directly and only delivers personal pushes and direct human words to the socket.
import { scoped } from "../shared/scope.ts";
import { normKarta } from "../shared/seat.ts";
import { hasSecretary } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { seatField } from "./fields.ts";
import { keyOf } from "./holdrecord.ts";
import { log } from "./streams.ts";

type Seat = { realm?: unknown; karta?: unknown; name?: unknown };

const S = scoped(() => ({
  refused: false,
  screenedBySeat: new Map<string, string | null>(),
}));

const seatKey = (p: Seat | string): string =>
  typeof p === "string"
    ? p
    : keyOf(String(p.realm ?? ""), normKarta(p.karta), String(p.name ?? ""));

/** The `secretary` field carried on `register` when narrow secretary mode is active (#12999 v3). */
export function secretaryFor(_p: Seat): { secretary?: "auto" } {
  if (CFG.satellite || !hasSecretary() || S.refused) return {};
  return { secretary: "auto" };
}

/** Record whether `place` is screened by a server secretary UUID (`hello` or `register` echo). */
export function noteServerSecretary(place: Seat | string, rawSecretary: unknown): void {
  const key = seatKey(place);
  if (typeof rawSecretary === "string" && rawSecretary.trim()) {
    S.screenedBySeat.set(key, rawSecretary.trim());
  } else if (rawSecretary === null) {
    S.screenedBySeat.set(key, null);
  }
}

/** True when `place` (or any held seat in this session) is confirmed screened by the house secretary. */
export function isServerScreened(place?: Seat | null): boolean {
  if (place) return Boolean(S.screenedBySeat.get(seatKey(place)));
  for (const id of S.screenedBySeat.values()) {
    if (id) return true;
  }
  return false;
}

const namesSecretaryRefusal = (...said: unknown[]): boolean =>
  said.some(
    (x) =>
      typeof x === "string" && (/\bsecretary\b/i.test(x) || /\/api\/chat\/collab\/seat\b/i.test(x)),
  );

function extractEchoedSecretary(
  args: Seat,
  structured: unknown,
  text: string,
): string | null | undefined {
  const sf = seatField(structured, "register") as Record<string, unknown> | undefined;
  const fromField = sf?.secretary === null ? null : (sf?.secretary ?? sf?.secretary_id);
  if (typeof fromField === "string" && fromField.trim()) return fromField.trim();
  if (fromField === null) return null;
  if (structured && typeof structured === "object") {
    const top = structured as Record<string, unknown>;
    const topSecretary = top.secretary === null ? null : (top.secretary ?? top.secretary_id);
    if (typeof topSecretary === "string" && topSecretary.trim()) return topSecretary.trim();
    if (topSecretary === null) return null;
    const standings = (structured as { standings?: unknown }).standings;
    if (Array.isArray(standings)) {
      for (const row of standings) {
        const rec = row as Record<string, unknown> | null;
        if (String(rec?.karta_seq ?? rec?.karta ?? "") !== normKarta(args.karta)) continue;
        if (args.name && String(rec?.standing ?? "").replace(/^.*:/, "") !== String(args.name))
          continue;
        const val = rec?.secretary;
        if (typeof val === "string" && val.trim()) return val.trim();
        return val === null ? null : undefined;
      }
      return undefined;
    }
  }
  const m = /\bsecretary(?:_id)?\b["']?\s*[:=]\s*["']([0-9a-f-]{16,})["']/i.exec(text);
  return m?.[1];
}

/**
 * Settle the answer to a `register` carrying `args.secretary`:
 * when accepted, records any echoed secretary UUID; when refused for `secretary` (older server or
 * house endpoint not yet deployed), strips `args.secretary`, remembers `S.refused`, and returns
 * `true` so `registergate` retries once without it.
 */
export function settleSecretary(
  args: Record<string, unknown>,
  ok: boolean,
  structured: unknown,
  text: string,
  ...said: unknown[]
): boolean {
  if (args.secretary === undefined) return false;
  if (ok) {
    const echoed = extractEchoedSecretary(args, structured, text);
    if (echoed !== undefined) noteServerSecretary(args, echoed);
    return false;
  }
  if (!namesSecretaryRefusal(text, ...said)) return false;
  if (!S.refused) {
    log("secretary refused by the server (register) — falling back to client-side inbound filter");
  }
  S.refused = true;
  delete args.secretary;
  return true;
}
