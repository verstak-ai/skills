// (graph @nks/nks-dev, node #15447) Direct /ws/{token} subscribe/hello/refusal wire helpers.
import { CHANNEL } from "../delivery/index.ts";
import { addressVersion } from "./api/public-version.ts";
import { serviceVersion } from "./api/service.ts";
import { words } from "./lang.ts";
import { heldSeat, positiveSeq, seatKey } from "./public-address.ts";

export interface HelloStanding {
  channel_seq?: number;
  spawned_for?: unknown;
  holder_gen?: number;
  standing_seq?: number;
  karta_seq?: number;
  pending?: number;
  realm?: string;
  secretary?: { realm: string; standing_seq: number } | null;
  standing?: string;
  standing_id?: string;
}

export async function serviceUp(socketUrl: string): Promise<{ version?: string } | null> {
  return serviceVersion(socketUrl, { signal: AbortSignal.timeout(5000) })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
}

export function deadTokenAdvice(code: number): string {
  return words(CHANNEL).deadTokenAdvice(code);
}

export interface ResumeSeat {
  realm: string;
  standing_seq: number;
  channel_seq: number;
  holder_gen: number;
  spawned_for: { room: number; invite: number } | null;
}

export interface ResumeRequest {
  client_key: string;
  previous: ResumeSeat[];
}

export const DEAD_WS_REFUSALS = new Set(["secret_invalid", "secret_dead"]);
export const TERMINAL_WS_REFUSALS = new Set([
  "holder_changed",
  "client_key_required",
  "resume_invalid",
  "idempotency_key_reused",
  "receipt_unavailable",
  "session_id_invalid",
]);

export function subscribeFrame(
  session: string | null,
  resume: ResumeRequest | null,
): Record<string, unknown> {
  return {
    type: "subscribe",
    public_addresses: addressVersion,
    ...(session ? { session_id: session } : {}),
    ...(resume ? { resume } : {}),
  };
}

export function validDirectHello(
  frame: {
    public_addresses?: unknown;
    channel_seq?: unknown;
    standings?: Array<{ realm?: string; standing_seq?: number; holder_gen?: number }>;
  },
  prior: { channel: number; seats: Map<string, number> } | undefined,
): boolean {
  const channel = frame.channel_seq;
  const list = Array.isArray(frame.standings) ? frame.standings : null;
  return (
    frame.public_addresses === addressVersion &&
    positiveSeq(channel) &&
    list !== null &&
    list.length > 0 &&
    !list.some((s) => !heldSeat(s, channel)) &&
    new Set(list.map(seatKey)).size === list.length &&
    (!prior ||
      (prior.channel === channel &&
        ![...prior.seats].some(
          ([key, gen]) => !list.some((s) => seatKey(s) === key && s.holder_gen === gen),
        )))
  );
}
