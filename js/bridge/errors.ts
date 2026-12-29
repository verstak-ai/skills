import { envName } from "../delivery/index.ts";

export const NOT_SENT = "not-sent";
export const UNKNOWN = "unknown";
export type Outcome = typeof NOT_SENT | typeof UNKNOWN;

/** `version` — the server does not speak the agreed address format (versiongate.ts). */
export type UpstreamKind = "network" | "auth" | "session" | "http" | "version";

export class UpstreamError extends Error {
  static readonly NOT_SENT: typeof NOT_SENT = NOT_SENT;
  static readonly UNKNOWN: typeof UNKNOWN = UNKNOWN;
  kind: UpstreamKind;
  // `presented` carries the access token the refused request actually used —
  // knowledge only the caller has. The store may have moved on since, and a
  // token a sibling has already replaced must not be blamed for this refusal.
  presented: string | null;
  // `outcome` says whether the request this error ends could ALREADY have taken
  // effect upstream. NOT_SENT — it never reached the server, so a retry is free.
  // UNKNOWN — it went out and the answer was lost, so a blind retry may write a
  // second time. Nothing between those two is honest, and saying neither is what
  // made "retry the call" dangerous: under one sentence lived both outcomes, and
  // the caller could not tell them apart. Witnessed: an update reported as failed
  // had applied, and the retry advised by that sentence collided with its own
  // first write.
  outcome: Outcome;
  // `retryable` marks a network failure worth another knock from the bridge
  // itself: a connection that failed outright. A timeout is not — it already
  // spent the whole deadline, and repeating it multiplies the wait.
  retryable: boolean;
  constructor(
    message: string,
    kind: UpstreamKind,
    presented: string | null = null,
    outcome: Outcome = UNKNOWN,
    retryable = false,
  ) {
    super(message);
    this.kind = kind;
    this.presented = presented;
    this.outcome = outcome;
    this.retryable = retryable;
  }
}

// The server is down for the whole machine (downwindow.ts): either the window refused this
// call before it left, or this call's own failure is what opened or stepped the window. It
// is the same `network` kind the callers already read — the handshake stands on its last
// server answer — and nothing here is the caller's to retry: the bridge knocks the server
// again by itself, so the verdict never says «retry freely» (deliver.ts).
export class DownError extends UpstreamError {
  /** How long before the bridge's next knock, on this machine's clock. */
  waitMs: number;
  constructor(
    /** The failure's own words (`upstream unreachable: …`); null — refused before it left. */
    cause: string | null,
    outcome: Outcome,
    retryable: boolean,
    waitMs: number,
  ) {
    super(downMessage(cause, waitMs), "network", null, outcome, retryable);
    this.waitMs = waitMs;
  }
}

// Nothing repeats the call without a new one: the word names the wait, not a retry (#11375).
const downMessage = (cause: string | null, waitMs: number): string =>
  `${cause ? `${cause} — ` : "not sent — "}server unavailable — call again in about ` +
  `${Math.max(1, Math.ceil(waitMs / 1000))} s`;

export class TokenError extends Error {
  oauthError: string | undefined;
  status: number;
  oauthMessage: string | undefined;
  constructor(
    message: string,
    oauthError: string | undefined,
    status: number,
    oauthMessage: string | undefined,
  ) {
    super(message);
    this.oauthError = oauthError;
    this.status = status;
    this.oauthMessage = oauthMessage;
  }
}

// The token endpoint said 200 and its answer did not come whole: what it did is
// as unknown as if no answer had come at all.
export class AnswerCut extends Error {}

// Only these OAuth errors prove the grant itself is dead; anything else
// (network, 5xx, temporarily_unavailable) must NOT burn the refresh token
// or drag the user into the browser.
export const DEFINITIVE_OAUTH_ERRORS = new Set([
  "invalid_grant",
  "invalid_token",
  "invalid_client",
  "unauthorized_client",
]);

// The personal access token the bridge was given is refused by the server. No
// refresh, no browser, no wait repairs this: only a human with a new token.
export class TokenRefused extends Error {}

// `note` rides beside the link when the grant is whole and would come back by
// itself — the login offered instead of a wait, never a wait itself (#4794).
// `device` is the same login's sign-in page with a code, for a human whose
// browser is on another device than the bridge (#6570); a string in its place
// is why there is none — the server has no client for it (#6619).
// The code's end as a moment, not a span: the answer is read whenever the human
// gets it, and «about 5 min» is false by then.
export const utcTime = (ms: number): string =>
  new Date(ms).toISOString().replace("T", " ").slice(0, 19) + " UTC";

export class AuthPending extends Error {
  authorizeUrl: string;
  /** The same login's page and code for another device; null — none is offered. */
  device: { link: string; user_code: string; expires_at: number } | null;
  constructor(
    url: string,
    note?: string,
    device?: { link: string; user_code: string; expires_at: number } | string,
  ) {
    super(
      `authorization required — open in a browser: ${url}${note ? ` (${note})` : ""}` +
        (typeof device === "string"
          ? ` — no sign-in by code: ${device}`
          : device
            ? ` — or sign in from another device: ${device.link} (code ${device.user_code}, ` +
              `valid until ${utcTime(device.expires_at)}; a call after that brings a new one)`
            : "") +
        ` — or give the bridge a personal access token instead (${envName("BRIDGE_TOKEN")}, or the file <auth-dir>/token)`,
    );
    this.authorizeUrl = url;
    this.device = device && typeof device !== "string" ? device : null;
  }
}

// A refusal that clears itself by waiting: the grant is whole, the move simply
// did not happen yet. Collapsing this into "it failed" sends an agent fixing what
// only time fixes — so the KIND travels with the error to the verdict.
//
// The kind only, never a second copy of the wait: these messages already name
// their interval, measured on the SERVER's clock, and a verdict that recomputed
// one would put two different numbers on one refusal — the caller would believe
// the smaller and knock into the same wall.
export class HoldOffError extends Error {
  // retryNow marks the one flavor where an immediate retry is the honest move:
  // the FIRST early refusal of a needed refresh. The cooldown refusal and a
  // refusal that repeats both name waits that are real.
  retryNow: boolean;
  // When the hold ends, on the server-corrected clock — the refresh token's own
  // hour; null when nobody knows. A caller sits out a short one inside the call
  // and answers a long one with the login.
  until: number | null;
  constructor(message: string, retryNow = false, until: number | null = null) {
    super(message);
    this.retryNow = retryNow;
    this.until = until;
  }
}

// `settled` marks a refusal no second knock can change: the refresh token's
// exp has passed — proof by the grant's own hours, and no server hiccup ever
// looks like that — or the server refused it at an endpoint discovery still
// names (graph @nks/nks-dev, node #11291).
export class DeadGrantError extends Error {
  settled: boolean;
  constructor(message: string, settled = false) {
    super(message);
    this.settled = settled;
  }
}

// Connection closed under the request with no answer: Node (undici) — UND_ERR_SOCKET
// "other side closed", Bun — ECONNRESET "The socket connection was closed unexpectedly".
const CLOSED = new Set(["UND_ERR_SOCKET", "ECONNRESET", "EPIPE"]);
export const closedUnder = (e: unknown): boolean => {
  const err = e as { code?: string; cause?: { code?: string } } | null;
  return CLOSED.has(err?.code ?? "") || CLOSED.has(err?.cause?.code ?? "");
};

export function errorCode(e: unknown): string | undefined {
  const err = e as { code?: string; cause?: { code?: string } } | null;
  return err?.cause?.code ?? err?.code;
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
