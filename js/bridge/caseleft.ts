// A case the seat left does not wake it with its closing (graph @nks/nks-dev, node #11594): the
// bridge remembers, per seat memory, the cases the seat left — by its own successful leave call
// or by its own `left` record — and forgets one on a join. A closing or closed record of such a
// case is marked not addressed, so it rides in the count instead of waking.
import { tool } from "../delivery/index.ts";
import { byMe } from "../shared/asks.ts";
import { type Frame } from "../shared/channel.ts";
import { obj, seatIs, str } from "../shared/room-fields.ts";
import { roomNo } from "./caseread.ts";
import { doors } from "./hold.ts";
import { canonRealm } from "./realms.ts";
import { type JsonRpcMessage } from "./types.ts";

/** A case by graph and number (or id): one number in two graphs is two cases. */
interface Left {
  realm: string;
  room: string;
}
/** Cases left, by the seat's memory path. */
const left = new Map<string, Left[]>();

/** Same graph by canonical name; a case named without its graph matches any. */
const sameGraph = (a: string, b: string): boolean => !a || !b || canonRealm(a) === canonRealm(b);
const sameCase = (x: Left, y: Left): boolean => x.room === y.room && sameGraph(x.realm, y.realm);

const forget = (path: string, c: Left): void =>
  void left.set(
    path,
    (left.get(path) ?? []).filter((x) => !sameCase(x, c)),
  );

function remember(path: string, c: Left): void {
  forget(path, c);
  left.get(path)?.push(c);
}

/** A successful leave remembers the case on every door of the session, a join forgets it. */
export function noteCaseLeft(name: unknown, args: unknown, reply: JsonRpcMessage): void {
  if (name !== tool("case") || reply.error || reply.result?.isError) return;
  const a = obj(args);
  const c = { realm: str(a.realm) ? canonRealm(a.realm) : "", room: roomNo(a.room) };
  if (!c.room || (a.action !== "leave" && a.action !== "join")) return;
  for (const d of doors())
    if (a.action === "leave") remember(d.seenPath, c);
    else forget(d.seenPath, c);
}

/** The frame's case as remembered: its graph, and each of its number and id. */
function casesOf(frame: Frame): Left[] {
  const r = obj((frame as Record<string, unknown>).room);
  const realm = str(r.realm) || str((frame as Record<string, unknown>).realm);
  return [str(r.seq), str(r.id)].filter(Boolean).map((room) => ({ realm, room }));
}

const kindOf = (frame: Frame): string => str((frame as Record<string, unknown>).event_kind);

/** The seat's own joined or left record: by its author or the seat it names. */
const ownMove = (frame: Frame): boolean =>
  byMe(frame as Record<string, unknown>) ||
  seatIs(frame as Record<string, unknown>, obj(obj(frame.line).fields).standing) === true;

/** On delivery: an own move updates the memory; a closing of a left case is marked not addressed. */
export function quietLeftClosing(frame: Frame, seenPath: string): void {
  const kind = kindOf(frame);
  const cases = casesOf(frame);
  if (!cases.length) return;
  if ((kind === "room.left" || kind === "room.joined") && ownMove(frame)) {
    if (kind === "room.left") remember(seenPath, cases[0]);
    else for (const c of cases) forget(seenPath, c);
    return;
  }
  if (kind !== "room.closing" && kind !== "room.closed") return;
  const mem = left.get(seenPath) ?? [];
  if (cases.some((c) => mem.some((x) => sameCase(x, c)))) frame.addressed = false;
}
