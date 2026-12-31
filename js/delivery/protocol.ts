// Protocol names the bridge speaks with the server, the harness and its own plugins:
// derived from the product name, except the keys the server's own surface confirms
// (serverProtocol).
import { TOOL_PREFIX } from "./config.ts";
import type { Lang } from "./lang.ts";
import { BRIDGE_NAME, PRODUCT } from "./product.ts";

/** Identifies the orchestrator on a tact request. */
export const ORCHESTRA_HEADER = `X-${PRODUCT[0].toUpperCase()}${PRODUCT.slice(1)}-Orchestra`;
/** Reports local harness readiness and model pauses on a live invites poll (graph @nks/nks-dev, node #15101). */
export const MODEL_HEALTH_HEADER = `X-${PRODUCT[0].toUpperCase()}${PRODUCT.slice(1)}-Model-Health`;

/** Tool prefix of the delivery's server: the build's `verstak_`, or the machine's config.json. */
export { TOOL_PREFIX };
/** A server tool name: `tool("stand")` is `verstak_stand` under the build prefix. */
export const tool = (name: string): string => `${TOOL_PREFIX}${name}`;

/** A plugin-to-bridge method (OpenCode, pi): `method("resume")` is `verstak/resume`. */
export const method = (name: string): string => `${PRODUCT}/${name}`;

/** MCP notification loggers: channel frames and the bridge's own word. */
export const LOGGERS = { channel: `${PRODUCT}-channel`, bridge: BRIDGE_NAME } as const;

/** Prefix of the bridge's and its clients' internal JSON-RPC ids — the bridge knows its own calls by it. */
export const ID_PREFIX = `${PRODUCT}-`;

/**
 * The product mark on a frame the plugin puts into a session: two deliveries' frames in one
 * session stay apart, and the agent answers with its own delivery's tools.
 */
export const FRAME_MARK = `[${PRODUCT}]`;

/** The head of a frame laid out in sections (shared/frame-layout.ts): the product mark in it too. */
export const LAYOUT_HEAD = `[${PRODUCT} · `;

/**
 * The answer-fields key the bridge declares to the server in `capabilities.experimental` —
 * from the product name, like the other protocol keys.
 */
export const STRUCTURED_CAPABILITY = `${PRODUCT}/structured`;

/**
 * The mark opening an initial prompt's first line with the invitation pair: another delivery's
 * plugin in the same harness leaves a line without its own mark be (graph @nks/nks-dev, node #9959).
 */
export const SPAWN_LINE = `${PRODUCT}/spawned_for:`;

/**
 * The bridge client's `capabilities.experimental` key that confirms the harness executes a
 * stop by `method("halted")` (the OpenCode plugin): a stop order waits for its outcome.
 */
export const HALTS_CAPABILITY = `${PRODUCT}/halts`;

/**
 * The `capabilities.experimental` key of the server's initialize answer, opened by the seat header:
 * by it the server surface says whether it bound the session by that header
 * (`{ bound, opened?, … }`). No header, no key.
 */
export const STANDING_CAPABILITY = `${PRODUCT}/standing`;

/**
 * The key by which the bridge asks, in `capabilities.experimental` of its initialize, whether the
 * gateway takes a plan hint beside an oracle call, and under which the gateway answers with
 * `{ versions, maxBytes, maxDepth }` (graph @nks/nks-dev, node #15819).
 */
export const ORACLE_PLAN_CAPABILITY = `${PRODUCT}/oracle-plan`;

/**
 * `_meta` keys of a tool answer meant only for the bridge (graph @nks/nks-dev, nodes #6751, #7131):
 * hints of the expected move and the moves the call made. The first bridge declares it in the
 * initialize `capabilities.experimental` — so the server takes the nudges out of the answer's text;
 * it is also the wake frame's field carrying the session's unacknowledged hints to the seat's clients.
 */
export const HINTS_KEY = `${PRODUCT}/hints`;
export const DONE_KEY = `${PRODUCT}/done`;
/**
 * The bridge client's key (in this release the OpenCode plugin) in its initialize: "my wakes are
 * closed by hints". For the bridge only: the server's `HINTS_KEY` is declared by the bridge alone —
 * an older bridge forwards this key to the server, which ignores an unknown key and keeps the nudge
 * in the body.
 */
export const HINTS_WAKE_KEY = `${PRODUCT}/hints-wake`;
/**
 * The frame field set by a narrow session's bridge: the case tools are hidden, the hints call the
 * case secretary (graph @nks/nks-dev, node #14848).
 */
export const COLLAB_KEY = `${PRODUCT}/collab`;

/**
 * Server protocol keys not derived from the product name: the server's surface names them
 * (api refusal — `_meta[refusal]`). Confirmed 2026-10-08 against mcp.verstak.ai 0.108.0: its
 * initialize answer names `verstak/structured` and `verstak/refusal` in capabilities.experimental.
 */
export const serverProtocol = {
  refusal: "verstak/refusal",
} as const;

/**
 * The prose language the bridge asks the server for explicitly (a seat's `locale`,
 * `accept-language`), by session language.
 */
export const SERVER_LOCALE: Readonly<Partial<Record<Lang, string>>> = { en: "en" };
