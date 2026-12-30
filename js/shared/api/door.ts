// The one way a door of the api is asked (graph @nks/nks-dev, node #12838): the area modules
// beside this file hold every address of the api and call through here; the rest of the code
// calls their functions and knows no address. The address table of the api — node #12640.
import { namedFetch } from "../http.ts";
import { addressHeader, addressVersion } from "./public-version.ts";

/** A door's answer whose JSON body reads as the type the door declares. */
export interface Answer<T> extends Response {
  json(): Promise<T>;
}

/** The caller's part of a request — headers, signal, redirect; the door sets method and body. */
export type Init = Omit<RequestInit, "method" | "body">;

export type Method = "GET" | "POST" | "PATCH" | "DELETE";

/** One request to a door: the body, when given, goes as JSON. */
export function ask<T>(
  url: string,
  method: Method,
  init: Init,
  body?: unknown,
): Promise<Answer<T>> {
  const headers = new Headers(init.headers);
  headers.set(addressHeader, addressVersion);
  return namedFetch(url, {
    ...init,
    headers,
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }) as Promise<Answer<T>>;
}

/** A plain JSON object of an answer. */
export type Row = Record<string, unknown>;

/** The value as a plain JSON object, or null — an array, a scalar or null is none. */
export const rowOf = (v: unknown): Row | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : null;

/**
 * One request to a door whose module reads the answer: `json()` of a 2xx answer is the body in
 * the door's declared form — null when the body is not that form or not JSON; a refusal's
 * `json()` is null, its status, text and rule (`ruleOf`) are the caller's.
 */
export async function read<T>(
  url: string,
  method: Method,
  init: Init,
  parse: (v: unknown) => T | null,
  body?: unknown,
): Promise<Answer<T | null>> {
  const res = await ask<unknown>(url, method, init, body);
  const raw = res.json.bind(res);
  const json = (): Promise<T | null> =>
    res.ok ? raw().then(parse, () => null) : Promise.resolve(null);
  return Object.assign(res, { json }) as Answer<T | null>;
}

/** A refusal's rule: the first `errors[].rule` of its problem body; none — null. */
export async function ruleOf(res: Response): Promise<string | null> {
  try {
    const errors = rowOf(JSON.parse(await res.text()))?.errors;
    const rule = Array.isArray(errors) ? rowOf(errors[0])?.rule : null;
    return typeof rule === "string" ? rule : null;
  } catch {
    return null;
  }
}

/** A list page as the api answers it: a bare array, or items with a cursor. */
export type Listed<T> =
  T[] | { items?: T[]; cursor?: unknown; next_cursor?: unknown; next_since?: unknown };

/** An area of the api: the first segment of a door's address (graph @nks/nks-dev, node #12628). */
export type Area = "cases" | "graph" | "models" | "money" | "people" | "places";

/** The root of an area's doors, version 1: <api>/<area>/v1 — the address table, node #12640. */
export function areaRoot(base: string, area: Area): string {
  return `${base}/${area}/v1`;
}

/** The api beside the channel: the socket's origin under /api (graph @nks/nks-dev, node #7510). */
export function apiBase(socketUrl: string): string {
  return httpOrigin(socketUrl) + "/api";
}

/** Both schemes: with `wss:` alone a ws address never reached the service. */
export function httpOrigin(socketUrl: string): string {
  return new URL(socketUrl).origin.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
}

/**
 * The host of the api where MCP lives on a host of its own: `mcp.<domain>` → `app.<domain>`,
 * null for any other host. Production splits them, a stand serves both from one.
 */
export function apiHostBeside(serverUrl: string): string | null {
  const url = new URL(serverUrl);
  if (!url.hostname.startsWith("mcp.")) return null;
  url.hostname = "app." + url.hostname.slice("mcp.".length);
  return url.href;
}
