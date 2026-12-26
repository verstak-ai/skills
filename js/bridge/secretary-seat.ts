// Server-screened seat lifecycle under the agent-secretary (#12998, #12999 v3):
// when the session runs with the secretary for coordination, `register` asks the server
// (`secretary: "auto"`) to bind the seat to the user's house secretary seat (`standings.secretary_id`).
// An older server that refuses the `secretary` field triggers one retry without it. Screening is
// the server's alone: a screened seat gets personal pushes and direct human words, an unscreened
// one gets every frame, and the bridge delivers either as it came (#14805).
import { scoped } from "../shared/scope.ts";
import { normKarta } from "../shared/seat.ts";
import { hasSecretary } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { seatField } from "./fields.ts";
import { keyOf } from "./holdrecord.ts";
import { log } from "./streams.ts";

type Seat = { realm?: unknown; karta?: unknown; name?: unknown };

const REGISTER_HELLO_GRACE_MS = 3_000;

const S = scoped(() => ({
  refused: false,
  acceptedWithoutEcho: new Set<string>(),
  screenedBySeat: new Map<string, { id: string | null; registerAt?: number }>(),
}));

const seatKey = (p: Seat | string): string =>
  typeof p === "string"
    ? p
    : keyOf(String(p.realm ?? ""), normKarta(p.karta), String(p.name ?? ""));

/**
 * The `secretary` field carried on `register` (#12999 v3): `"auto"` when secretary mode is
 * active; `null` when leaving secretary mode on a seat previously confirmed screened so the server
 * clears `standings.secretary_id` instead of keeping the seat behind `:secretary`.
 */
export function secretaryFor(place: Seat): { secretary?: "auto" | null } {
  if (CFG.satellite || S.refused) return {};
  if (hasSecretary()) return { secretary: "auto" };
  if (isServerScreened(place) || S.acceptedWithoutEcho.has(seatKey(place)))
    return { secretary: null };
  return {};
}

/** True when the held seat's server-side secretary screening differs from the active profile. */
export function needsSecretarySync(place?: Seat | null): boolean {
  if (!place || CFG.satellite || S.refused) return false;
  // An accepted auto request needs no replay on a bound handshake, but is not proof of screening.
  return hasSecretary() !== (isServerScreened(place) || S.acceptedWithoutEcho.has(seatKey(place)));
}

/** Record whether `place` is screened by a server secretary UUID (`hello` or `register` echo). */
export function noteServerSecretary(
  place: Seat | string,
  rawSecretary: unknown,
  fromHello = false,
): void {
  const key = seatKey(place);
  S.acceptedWithoutEcho.delete(key);
  if (typeof rawSecretary === "string" && rawSecretary.trim()) {
    S.screenedBySeat.set(key, {
      id: rawSecretary.trim(),
      ...(fromHello ? {} : { registerAt: Date.now() }),
    });
  } else if (rawSecretary === null) {
    const prev = S.screenedBySeat.get(key);
    // At most one initial hello opened by connect right before register committed may carry a stale
    // null; consume that grace once within REGISTER_HELLO_GRACE_MS so any subsequent hello(null)
    // clears server screening instead of latching forever (#12999).
    if (
      fromHello &&
      prev?.id &&
      prev.registerAt !== undefined &&
      Date.now() - prev.registerAt <= REGISTER_HELLO_GRACE_MS
    ) {
      S.screenedBySeat.set(key, { id: prev.id });
      return;
    }
    S.screenedBySeat.set(key, { id: null });
  }
}

/** True when `place` (or any held seat in this session) is confirmed screened by the house secretary. */
export function isServerScreened(place?: Seat | null): boolean {
  if (place) return Boolean(S.screenedBySeat.get(seatKey(place))?.id);
  for (const entry of S.screenedBySeat.values()) {
    if (entry.id) return true;
  }
  return false;
}

export const secretaryRetry = (
  args: Record<string, unknown>,
  text: string,
  rule?: string,
): boolean =>
  args.secretary !== undefined &&
  // A launch refusal can name a seat called secretary (#9959).
  !rule?.startsWith("spawned_for_") &&
  [text, rule].some(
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
  const m = /\bsecretary(?:_id)?\b["']?\s*[:=]\s*["']?([0-9a-f-]{16,})["']?/i.exec(text);
  return m?.[1];
}

/**
 * Settle the answer to a `register` carrying `args.secretary`:
 * when accepted, records any echoed secretary UUID (or clears it when `args.secretary === null`);
 * when refused for `secretary` (older server or house endpoint not yet deployed), strips
 * `args.secretary`, remembers `S.refused`, and returns `true` so `registergate` retries once without it.
 */
export function settleSecretary(
  args: Record<string, unknown>,
  ok: boolean,
  structured: unknown,
  text: string,
  rule?: string,
): boolean {
  if (args.secretary === undefined) return false;
  if (ok) {
    const echoed = extractEchoedSecretary(args, structured, text);
    if (echoed !== undefined) noteServerSecretary(args, echoed);
    else if (args.secretary === null) noteServerSecretary(args, null);
    else if (args.secretary === "auto") S.acceptedWithoutEcho.add(seatKey(args));
    return false;
  }
  if (!secretaryRetry(args, text, rule)) return false;
  if (!S.refused) {
    log("secretary refused by the server (register) — the seat's frames come unscreened");
  }
  S.refused = true;
  delete args.secretary;
  return true;
}
