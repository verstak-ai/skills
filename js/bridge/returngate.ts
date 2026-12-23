// The machine's return gate (graph @nks/nks-dev, node #11375): one per server in the daemon —
// one process for all the machine's seats. A lost MCP session (404 on its id after an mcp
// restart) used to reopen at once in every session: a volley of initialize and register as wide
// as the number of seats, not of machines. Now the first session that comes to return is the
// probe, one per machine; the others that meet 404 or come to return (a re-registration after a
// self-update, a plugin reload, a daemon handover) wait for its outcome. The probe returned —
// the waiting go at most two at a time, each return after a random delay in a window that grows
// with their number (1 s each, capped at 60 s) — two returns at once too. The probe met 502/503/504 or no
// connection — the down window (downwindow.ts) stands: the waiting do not knock, their calls
// answer «not sent», and the next probe goes by the window's ladder (its file lock). Nothing
// returns ahead of a call: only a call that needs its session back comes here. Every other
// upstream initialize the daemon opens (new thin bridges after a plugin reload, the
// orchestrator's own session) goes through the same gate as "open": at once without
// contention, at most two in flight with everything else. A seat passes the gate once per
// return (#11413): a session that already came back through it goes on as its return's tail
// (its re-registration, a board read) — a slot of the two, no second draw, and never past a
// probe out for the server. Every wait here is the session's stay (gatestay.ts): a call whose
// time at the gate would pass ~20 s is not held — it answers at once, and the return goes on in
// its place. A probe that sent nothing (giveway.ts Unsent) proves nothing of the server: its duty
// passes to the next at the gate, of any kind, and the rest wait for that one's outcome. A bridge outside a daemon is a machine of its own: its gate holds only itself (README).
import { envName } from "../delivery/index.ts";
import { DownError } from "./errors.ts";
import { stayAt } from "./gatestay.ts";
import { Unsent } from "./giveway.ts";
import { sleep } from "./store.ts";
import { log } from "./streams.ts";

const envMs = (name: string, dflt: number): number => {
  const v = Number(process.env[envName(name)]);
  return Number.isFinite(v) && v > 0 ? v : dflt;
};
/** The window's growth per waiting session and its cap; the variables are for probes. */
const STEP_MS = envMs("BRIDGE_RETURN_STEP_MS", 1000);
const CAP_MS = envMs("BRIDGE_RETURN_CAP_MS", 60_000);
const AT_ONCE = 2;
/** The random draw in [0, 1); a probe may fix it (the BRIDGE_RETURN_DRAW variable) to see it drawn. */
const FIXED = ((v: string | undefined): number | null =>
  v && Number(v) >= 0 && Number(v) < 1 ? Number(v) : null)(
  process.env[envName("BRIDGE_RETURN_DRAW")],
);
const draw = (): number => FIXED ?? Math.random();

interface Gate {
  /** The probe's outcome while it is out: null — answered; a DownError — the server is down. */
  probe: Promise<unknown> | null;
  /** The last probe left unsent and nobody took its duty yet: the next at the gate is the probe. */
  vacant: boolean;
  /** Sessions waiting for the probe or their turn, of either kind. */
  waiting: number;
  /** Returns waiting or out: none — the next return to come is a probe. */
  returns: number;
  /** Knocks out now, of either kind, the probe's included: never more than AT_ONCE. */
  out: number;
  turns: (() => void)[];
}

/** The delay a return waiting for the probe will draw, on average: its best estimate (gatestay.ts). */
const drawnLater = (g: Gate): number => Math.min(CAP_MS, STEP_MS * g.waiting) * (FIXED ?? 0.5);

/** The probe's outcome: a DownError — the server is down, no knock goes; anything else — go on. */
async function probeOutcome(g: Gate): Promise<void> {
  for (let p = g.probe; p; p = g.probe) {
    const down = await p;
    // The server is down: the window stands — no knock; the call answers «not sent».
    if (down instanceof DownError) throw down;
  }
}

const gates = new Map<string, Gate>();
const gateOf = (server: string): Gate => {
  let g = gates.get(server);
  if (!g) {
    g = { probe: null, vacant: false, waiting: 0, returns: 0, out: 0, turns: [] };
    gates.set(server, g);
  }
  return g;
};

/** A slot of the AT_ONCE: free — taken now; else in turn, handed over by the one that ends. */
async function turn(g: Gate): Promise<void> {
  if (g.out < AT_ONCE && !g.turns.length) return void g.out++;
  await new Promise<void>((r) => g.turns.push(r));
}

/** A slot as this session's stay at the gate: its wait is the knocks ahead, not estimated. */
async function slot(g: Gate): Promise<void> {
  const end = stayAt(() => 0);
  try {
    await turn(g);
  } finally {
    end();
  }
}

function done(g: Gate): void {
  const next = g.turns.shift();
  if (next)
    next(); // the slot passes on, counted still
  else g.out--;
}

async function knocked<T>(g: Gate, knock: () => Promise<T>): Promise<T> {
  try {
    return await knock();
  } finally {
    done(g);
  }
}

/**
 * `knock` as the machine's probe. Its duty is taken before the first wait here, and its outcome
 * stands on the gate before anyone waiting for it goes on.
 */
async function asProbe<T>(g: Gate, knock: () => Promise<T>): Promise<T> {
  log("return gate: this session is the machine's probe");
  g.vacant = false;
  const run = slot(g).then(() => knocked(g, knock));
  const over = (e: unknown): DownError | null => {
    g.probe = null;
    g.vacant = e instanceof Unsent;
    return e instanceof DownError ? e : null;
  };
  const outcome = (g.probe = run.then(() => over(null), over));
  try {
    return await run;
  } finally {
    await outcome;
  }
}

/**
 * `knock` through the gate. "return" — a session coming back (a reopen after 404, a replayed
 * handshake after a handover, a seat's re-registration): the first return to come when none is
 * waiting or out is the probe, and the other returns and opens wait for its outcome. "open" —
 * any other upstream initialize the daemon opens: never a probe; without contention (no probe,
 * nobody waiting, a free slot) it goes at once. All go at most two at a time; every return but
 * the probe draws its random delay, an open — only with more than two waiting. "tail" — a knock
 * of a session that already came back through the gate (#11413): one of the two in flight, no
 * probe, no draw. Whatever its kind, a knock that finds a probe's duty vacant takes it.
 */
export async function throughGate<T>(
  server: string,
  knock: () => Promise<T>,
  kind: "return" | "open" | "tail" = "return",
): Promise<T> {
  const g = gateOf(server);
  if (kind === "tail") {
    // Not past the one probe (#11413): a probe out for the server holds the tail too.
    const end = stayAt(() => 0);
    try {
      while (g.probe) await probeOutcome(g);
      if (g.vacant) return await asProbe(g, knock);
      await turn(g);
    } finally {
      end();
    }
    return knocked(g, knock);
  }
  if (kind === "open" && !g.probe && !g.vacant && g.waiting === 0 && g.out < AT_ONCE) {
    g.out++;
    return knocked(g, knock);
  }
  const first = kind === "return" && !g.probe && g.returns === 0;
  if (kind === "return") g.returns++;
  const came = Date.now();
  try {
    if (first) return await asProbe(g, knock);
    g.waiting++;
    let waits = true; // the probe is out, not waiting: only the others share the window
    try {
      const forProbe = stayAt(() => (kind === "return" ? drawnLater(g) : 0));
      try {
        while (g.probe) await probeOutcome(g);
      } finally {
        forProbe();
      }
      if (g.vacant) {
        g.waiting--;
        waits = false;
        return await asProbe(g, knock);
      }
      // Every return after the probe's outcome spreads over the window (#11375): two returns at
      // once are not two knocks in the same second. An open spreads only in a crowd: a few
      // behind the two in flight just take their turns.
      if (kind === "return" || g.waiting > AT_ONCE) {
        const window = Math.min(CAP_MS, STEP_MS * g.waiting);
        const wait = Math.floor(draw() * window);
        log(
          `return gate: ${g.waiting} waiting — this one goes in ${wait} ms (window ${window} ms)`,
        );
        const until = Date.now() + wait;
        const delayed = stayAt(() => until - Date.now()); // a call this far away is not held
        try {
          await sleep(wait);
        } finally {
          delayed();
        }
      }
      const from = Date.now();
      await slot(g);
      const now = Date.now();
      log(`return gate: admitted after ${now - came} ms (waited for slot ${now - from} ms)`);
    } finally {
      if (waits) g.waiting--;
    }
    return await knocked(g, knock);
  } finally {
    if (kind === "return") g.returns--;
  }
}
