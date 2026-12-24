import assert from "node:assert/strict";
import test from "node:test";
import { attachPlaces, autoAttachable, pickSeat, refuseAttach } from "./attach.ts";
import type { BridgePlace } from "./bridge.ts";

const LAUNCH = "16-m3.skills.opus-4-6.run-8f472a745562";

const place = (name: string, over: Partial<BridgePlace> = {}): BridgePlace => ({
  standingKey: `${name}--931--_nks_nks-dev`,
  name,
  realm: "@nks/nks-dev",
  karta: "931",
  address: name,
  listening: false,
  cwd: `/home/dev/.bb/plugins/environment-personal-workspace/host-data/workspaces/thr_${name.replace(/\W/gu, "")}`,
  harness: "claude-code",
  pending: 0,
  orchestra: false,
  satellite: false,
  ...over,
});
const refused = (p: BridgePlace): string | undefined => refuseAttach(p.standingKey, p)?.code;

test("a seat the bridge marks as an orchestrator launch's is refused, a plain one is not", () => {
  assert.equal(refused(place("a")), undefined);
  assert.equal(refused(place("b", { orchestra: true })), "orchestra_run");
});

test("a bridge that does not mark (4.16.0 and older): a launch's seat name is refused", () => {
  assert.equal(refused(place(LAUNCH, { orchestra: null })), "orchestra_run");
  assert.equal(refused(place("plain", { orchestra: null })), undefined);
  // a named key status does not list: judged by its name
  assert.equal(refuseAttach(`${LAUNCH}--931--_nks_nks-dev`, undefined)?.code, "orchestra_run");
  assert.equal(refuseAttach("plain--931--_nks_nks-dev", undefined), null);
});

test("a seat of a harness the bridge notifies itself is refused by its key too, a plain MCP entry's is not", () => {
  for (const harness of ["opencode-verstak", "pi-verstak"]) {
    const p = place("own", { harness });
    const r = refuseAttach(p.standingKey, p);
    assert.equal(r?.code, "hears_itself");
    assert.match(r.message, new RegExp(harness, "u"));
  }
  for (const harness of ["opencode", "claude-code", "antigravity-client", "codex-mcp-client", ""])
    assert.equal(refused(place("deaf", { harness })), undefined, harness);
  // Unloaded by BB: the bridge's daemon holds the seat and wakes the thread (#14829).
  assert.equal(refused(place("asleep", { harness: "parked", bbThread: "thr_me" })), "hears_itself");
  // both reasons hold: the orchestrator's is said, it names who wakes the thread
  assert.equal(refused(place("run", { harness: "opencode-verstak", orchestra: true })), "orchestra_run");
});

test("an attach without the bridge's places fails closed, with the reason", async () => {
  const r = await attachPlaces(() => Promise.reject(new Error("verstak-bridge status timed out after 5000ms")));
  assert.ok(!Array.isArray(r));
  assert.equal(r.code, "bridge_status_failed");
  assert.match(r.message, /timed out/u);
  assert.deepEqual(await attachPlaces(() => Promise.resolve([place("a")])), [place("a")]);
});

const REPO = "/home/dev/code/repo";
const seat = (name: string, over: Partial<BridgePlace> = {}): BridgePlace =>
  place(name, { cwd: REPO, ...over });
const pick = (
  places: BridgePlace[],
  over: { threadPath?: string | null; realm?: string } = {},
  bound: Record<string, string> = {},
): string => {
  const r = pickSeat(places, { threadId: "thr_me", threadPath: REPO, ...over }, (key) => bound[key]);
  return "code" in r ? `${r.code}: ${r.hint}` : r.name;
};

test("a keyless attach takes the seat of its own thread among many, also in one folder", () => {
  const mine = seat("mine", { bbThread: "thr_me" });
  const others = [
    seat("other", { bbThread: "thr_other" }),
    seat("terminal", { bbThread: null }),
    seat("oc", { harness: "opencode-verstak", bbThread: "thr_oc" }),
  ];
  assert.equal(pick([...others, mine]), "mine");
  // no seat of this thread: another thread's is never taken, a terminal's is only named
  assert.match(pick([others[0]!]), /^standing_not_found/u);
  assert.match(pick([others[1]!]), /^standing_ambiguous.*bb verstak attach terminal--931--/u);
});

test("a keyless attach with several seats of the thread names the ready command of each, only its own", () => {
  const said = pick([
    seat("a", { bbThread: "thr_me" }),
    seat("b", { bbThread: "thr_me", realm: "@nks/other", standingKey: "b--1--_nks_other" }),
    seat("other", { bbThread: "thr_other" }),
  ]);
  assert.match(said, /^standing_ambiguous/u);
  assert.match(said, /`bb verstak attach a--931--_nks_nks-dev`/u);
  assert.match(said, /`bb verstak attach b--1--_nks_other`/u);
  assert.doesNotMatch(said, /other--931/u);
  assert.equal(
    pick([seat("a", { bbThread: "thr_me" }), seat("b", { bbThread: "thr_me", realm: "@nks/other" })], {
      realm: "@nks/other",
    }),
    "b",
  );
});

test("a keyless attach does not double a harness that hears itself, nor pass an orchestrator launch by", () => {
  assert.match(pick([seat("oc", { harness: "opencode-verstak", bbThread: "thr_me" })]), /^hears_itself/u);
  // picked, then refused with its own reason by refuseAttach
  assert.equal(pick([seat(LAUNCH, { bbThread: "thr_me", orchestra: true })]), LAUNCH);
});

test("a bridge that names no threads (4.16.0 and older): the thread's folder decides, else ready commands", () => {
  const away = seat("away", { cwd: "/home/dev/elsewhere" });
  assert.equal(pick([seat("here"), away]), "here");
  assert.equal(pick([seat("here"), seat("twin")], {}, { "twin--931--_nks_nks-dev": "thr_twin" }), "here");
  const two = pick([seat("here"), seat("twin"), away]);
  assert.match(two, /^standing_ambiguous.*attach here--.*attach twin--/u);
  assert.doesNotMatch(two, /away/u);
  assert.match(pick([away], { threadPath: null }), /^standing_ambiguous.*attach away--/u);
  assert.match(pick([]), /^standing_not_found/u);
});

test("a seat known only by the thread's own workspace is not taken back from the thread it is bound to", () => {
  const cwd = "/home/dev/.bb/host-data/workspaces/thr_me";
  const key = "ws--931--_nks_nks-dev";
  for (const bbThread of [null, undefined]) {
    const ws = seat("ws", { cwd, bbThread });
    assert.equal(pick([ws]), "ws");
    assert.match(pick([ws], {}, { [key]: "thr_other" }), /^standing_not_found/u);
  }
  // the bridge's own word is stronger than an old binding
  assert.equal(pick([seat("ws", { bbThread: "thr_me" })], {}, { [key]: "thr_other" }), "ws");
});

test("auto-attach takes a seat whose thread the bridge names, whatever its folder; a subagent's never", () => {
  const sub = seat("named.sub-1", { bbThread: "thr_me", satellite: true });
  const seats = [seat("named", { bbThread: "thr_me" }), seat("unnamed"), sub];
  assert.equal(pick(seats), "named");
  const got = autoAttachable(seats, () => false, new Set());
  assert.deepEqual(
    got.map((g) => [g.place.name, g.threadId]),
    [["named", "thr_me"]],
  );
});

test("auto-attach leaves alone what a hand detached, an orchestrator launch, a listened or bound seat", () => {
  const places = [
    place("free"),
    place("detached"),
    place("launch", { orchestra: true }),
    place(LAUNCH, { orchestra: null }),
    place("heard", { listening: true }),
    place("bound"),
    place("elsewhere", { cwd: "/home/dev/project" }),
    place("oc", { harness: "opencode-verstak" }),
  ];
  const got = autoAttachable(places, (key) => key.startsWith("bound--"), new Set([places[1]!.standingKey]));
  assert.deepEqual(
    got.map((g) => [g.place.name, g.threadId]),
    [["free", "thr_free"]],
  );
});

test("an explicit key cannot attach a self-listening harness or a satellite", () => {
  for (const harness of ["opencode-verstak", "pi-verstak"]) {
    assert.equal(refused(place("a", { harness })), "hears_itself");
  }
  assert.equal(refused(place("a", { satellite: true })), "satellite");
});

test("an explicit key cannot transfer a live seat from another BB thread", () => {
  const seat = place("a", { bbThread: "thr_a" });
  assert.equal(refuseAttach(seat.standingKey, seat, "thr_b")?.code, "other_thread");
  assert.equal(refuseAttach(seat.standingKey, seat, "thr_a"), null);
});
