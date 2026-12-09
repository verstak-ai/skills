// The one way a door of the api is asked (graph @nks/nks-dev, node #12838): the area modules
// beside this file hold every address of the api and call through here; the rest of the code
// calls their functions and knows no address. The address table of the api — node #12640.
import { namedFetch } from "../http.ts";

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
  return namedFetch(url, {
    ...init,
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }) as Promise<Answer<T>>;
}

/** A list page as the api answers it: a bare array, or items with a cursor. */
export type Listed<T> =
  T[] | { items?: T[]; cursor?: unknown; next_cursor?: unknown; next_since?: unknown };

/** The api beside the channel: the socket's origin under /api (graph @nks/nks-dev, node #7510). */
export function apiBase(socketUrl: string): string {
  return httpOrigin(socketUrl) + "/api";
}

/** Both schemes: with `wss:` alone a ws address never reached the service. */
export function httpOrigin(socketUrl: string): string {
  return new URL(socketUrl).origin.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
}
