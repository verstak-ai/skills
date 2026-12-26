// Only agent calls, with the same proven live primary place at both ends (#15112, @nks/nks-dev).
import { method, tool } from "../delivery/index.ts";
import { scoped } from "../shared/scope.ts";
import { CFG } from "./config.ts";
import { H } from "./holdstate.ts";
import { include, service } from "./place-journal-policy.ts";
import { appendRow, observation } from "./place-journal-store.ts";
import { observedPlaceAttrs } from "./placefields.ts";
import { canonRealm } from "./realms.ts";
import { state } from "./transport.ts";
import type { JsonRpcMessage } from "./types.ts";

function place() {
  const s = state.standing,
    d = H.door;
  if (
    !s ||
    !d?.address ||
    !d.standingId ||
    d.addressDerived ||
    !H.proven ||
    H.unheard ||
    !H.holder?.alive ||
    H.parked
  )
    return null;
  const realm = canonRealm(s.realm);
  if (!/^@[\w.-]+\/[\w.-]+$/.test(realm) || /\/mind$/i.test(realm)) return null;
  const parent = observedPlaceAttrs().satellite_of;
  return {
    id: d.standingId,
    address: d.address,
    role: String(s.karta).replace(/^#/, ""),
    realm,
    parent: CFG.satellite ? parent || null : "",
    server: CFG.serverUrl,
  };
}
type Place = NonNullable<ReturnType<typeof place>>;
let peers: () => Place[] = () => [];
export const journalPeers = (list: typeof peers) => {
  peers = list;
};
export { place as journalPlace };

const names = new Map(
  [
    "oracle",
    "collab",
    "case",
    "channel",
    "realm",
    "look",
    "orient",
    "history",
    "search",
    "semantic_search",
    "batch",
    "arrow",
    "delete_node",
    "update",
    ...["holon", "phenomenon", "karta", "kriya", "vimarsha", "bianhua"].map((x) => "add_" + x),
  ].map((x) => [tool(x), x]),
);
const actions = new Set(
  "? realm node delta invert revert restore_node restore_edge create update delete archive unarchive care_debt care_recheck care_release link reconnect read history ask answer ack join leave say line talk mine at invite withdraw propose_close object settle list send register connect close revoke stop agents".split(
    " ",
  ),
);
const address = (v: unknown) => {
  const seq = typeof v === "string" || typeof v === "number" ? String(v) : "";
  return /^(?:#?\d{1,12}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(seq)
    ? seq
    : undefined;
};
type Previous = { epoch: string; seat: string; kind: string; outcome: string };
const session = scoped(() => ({ last: null as Previous | null }));

export function startJournal(msg: JsonRpcMessage) {
  try {
    const kind = names.get(msg.params?.name);
    if (!kind) return;
    const root = CFG.authDir,
      o = observation(root);
    if (!o) return;
    const p = place();
    if (!p) return;
    const eligible = include(p, o, peers);
    if (eligible === false) return;
    if (eligible === null) {
      appendRow(root, o.epoch, { skipped: 1 });
      return;
    }
    const start = Date.now();
    const args = msg.params?.arguments;
    const project = canonRealm(args?.realm) === p.realm;
    const mediated = kind === "oracle" || kind === "collab";
    const last = session.last;
    const previous =
      last?.epoch === o.epoch && last.seat === p.id
        ? { kind: last.kind, outcome: last.outcome }
        : null;
    const action = actions.has(args?.action) ? args.action : undefined;
    const source = address(args?.source ?? args?.from);
    const target = address(
      args?.node_id ?? args?.room ?? args?.focus ?? args?.node ?? args?.target ?? args?.to,
    );
    return (reply?: JsonRpcMessage) => {
      try {
        if (place()?.id !== p.id || observation(root)?.epoch !== o.epoch) return;
        const meta = reply?.result?._meta?.[method("mediator")];
        const outcome = !reply
          ? "unknown"
          : meta?.status === "not_established"
            ? "not_established"
            : reply.error || reply.result?.isError
              ? "error"
              : "ok";
        const at = new Date(start).toISOString();
        if (mediated) session.last = { epoch: o.epoch, seat: p.id, kind, outcome };
        if (!project) {
          appendRow(root, o.epoch, { kind, outcome });
          return;
        }
        const detail = mediated ? service(meta, p.realm) : { action, source, target, previous };
        appendRow(root, o.epoch, {
          at,
          kind,
          outcome,
          ms: Math.max(0, Date.now() - start),
          seat: p.id,
          role: p.role,
          realm: p.realm,
          ...detail,
        });
      } catch {
        /* Observation never changes delivery. */
      }
    };
  } catch {
    return;
  }
}
