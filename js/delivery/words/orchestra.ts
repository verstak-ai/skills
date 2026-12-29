// The orchestra subcommand: the bridge orchestrator leading agents (graph @nks/nks-dev, nodes
// #7513, #7514, #8202): the flag, the graph boundary and one tact — through the machine daemon's
// local entrance. The daemon owns the launches; the flag lies next to the grant and outlives a
// daemon restart.
import type { Lang } from "../lang.ts";
import { envName, PRODUCT } from "../product.ts";
import { tool } from "../protocol.ts";

/** The narrow profile a raised agent works in (graph @nks/nks-dev, node #13260): the oracle
 * mediator with or without the collab secretary, or the raw graph with collab only. */
export type NarrowBriefMode = "oracle_collab" | "oracle_case" | "graph_collab";

export interface OrchestraWords {
  usage: () => string;
  /** No daemon — the operation is refused with its reason, not in silence. */
  noDaemon: () => string;
  /** The entrance is silent: the daemon listens but did not answer in time. */
  doorSilent: () => string;
  /** The line is no known action of the entrance. */
  unknownOp: (op: string) => string;
  /** The entrance's service refused with an error — an answer to the caller, not silence. */
  doorError: (message: string) => string;
  /** The machine gave no consent: neither `on` typed at a terminal nor the daemon's environment. */
  notAdmitted: () => string;
  /** realms — the named boundary, comma-separated (may be empty). */
  on: (realms: string) => string;
  /** The short rN form does not ride the REST api — the boundary is not taken; name the full address. */
  onShortRealm: (realms: string) => string;
  off: () => string;
  /** tact — the lines of cursors and last tact outcomes joined by "; " (may be empty). */
  status: (on: boolean, realms: string, found: string, tact?: string) => string;
  /** The tact is empty: off, or the named boundary is empty — nothing to read. */
  stepEmpty: () => string;
  /** parts — the tact's per-graph lines, already joined by "; ". */
  step: (parts: string) => string;
  /** One graph of the tact: invitations, signals and their causes (the api's words for causes). */
  tactRealm: (realm: string, invites: number, signals: number, causes: string) => string;
  /** A graph of the tact did not resolve, read or lead: its cursor did not move, no stop of it went out; the others are led. */
  stepReadError: (realm: string, why: string) => string;
  /** A live seat's short form does not resolve through the realm list — the boundary is incomplete, the tact refused. */
  stepUnresolvedRealm: (realm: string, why: string) => string;
  /** The api address is unknown: no live channel and no hold records — the channel carries it, not the MCP server. */
  stepNoApi: () => string;
  /** The caller left before the tact ended: its refusal is already spoken — no cursor moved. */
  stepGone: () => string;
  /** The status line of a graph's last tact: outcome, cursor and when. */
  tactOut: (realm: string, invites: number, signals: number, cursor: string, at: string) => string;
  /** The status line of a graph the last tact did not read or lead: the code and the tact's time. */
  tactFailed: (realm: string, code: string, at: string) => string;
  /** The word to the --notify role: failed — the graphs with their codes joined by ", "; empty — every graph reads again. */
  notice: (failed: string) => string;
  /** on --notify: the role is named neither by number nor as @owner/slug#number — the flag is not moved. */
  onNotifyInvalid: (value: string) => string;
  /** The status line of a word to the --notify role that did not go out. */
  noticeUnsent: (target: string, why: string) => string;
  /** The status line of a repository's clone: cloning (running in the daemon's background), cloned or failed with its reason, and since when. */
  cloneOut: (repository: string, state: string, why: string, at: string) => string;
  /** lines — the tact's leading outcomes (raising and extinguishing) joined by "; ". */
  lead: (lines: string) => string;
  /** The outcome for one invitation: graph, case (id), the invitation's number in it and the outcome code (the api's and the bridge's words). */
  leadRow: (realm: string, room: string, invite: number, code: string) => string;
  /** A launch of an earlier build whose case is not proven, and a call that may have been its call (#15497). */
  legacyRun: (karta: number, state: string, at: string, tree: string) => string;
  legacyHeld: () => string;
  /** A raise refused, said in the invitation's case now (#12929). */
  caseRefused: (code: string) => string;
  /** bb_project_missing: the command the user adds the checkout's project to bb with (#13826). */
  bbProjectHint: (name: string, root: string) => string;
  /** bb_host_unknown: file — where bb keeps this machine's id. */
  bbHostHint: (file: string) => string;
  /** The same refusal by this account already stands in the case: no take, no second refusal. */
  caseRefusedAlready: (code: string) => string;
  /** The outcome code of an invitation whose raised seat has ended. */
  seatEnded: () => string;
  /** A dozing dsh session's state: cursor — the case entry it waits after (empty — the journal start). */
  dormant: (cursor: string) => string;
  /** The flag lies, but the machine has not admitted the orchestrator — nothing raised or extinguished. */
  leadNotAdmitted: () => string;
  /** The demands snapshot is incomplete — nothing is raised or extinguished by it. */
  leadIncomplete: (errors: string) => string;
  /** The launcher descriptions in mind did not read — nothing is raised. */
  leadNoLaunchers: (why: string) => string;
  /** A launcher description in mind is unfit — nothing is raised by it; nodes — the refusal's mind nodes as "#76, #79". */
  leadDescription: (what: string, code: string, nodes?: string) => string;
  /** The hour the descriptions were last read under the status rows of cards and hanging calls: they are of that
   * hour; a repair reaches a hanging call with a delay of up to minutes. */
  leadRead: (at: string, minutes: number) => string;
  /** The account's orders did not read — a stop on demand goes unseen this tact. */
  leadOrdersUnread: (why: string) => string;
  /** The raised agent's brief, after the spawned_for line. */
  bbStandBrief: (cwd: string, spawnedFor: string) => string;
  brief: (
    realm: string,
    karta: number,
    room: string,
    invite: number,
    narrowMode?: NarrowBriefMode,
  ) => string;
  /** The brief of an agent raised by dsh: its launch line, its seat first, then the case. */
  dshBrief: (realm: string, karta: number, room: string, narrowMode?: NarrowBriefMode) => string;
  /** Added to the brief of an agent raised in bb (#14523): the parent thread is a place in the list, not an addressee. */
  bbParentBrief: () => string;
  /** The brief continuing a doze: a word in the case raises the same dsh session. */
  dshContinueSeat: (room: string, words: number, narrowMode?: NarrowBriefMode) => string;
  /** The brief continuing a bb thread whose background work the runtime's unloading cut (#14753). */
  bbContinueCut: (room: string, narrowMode?: NarrowBriefMode) => string;
  /** child — a case the run itself opened under the call's case (#14776); n — the record's number in it. */
  childContinue: (room: string, child: string, n: number, narrowMode?: NarrowBriefMode) => string;
  dshContinue: (room: string, n: number, narrowMode?: NarrowBriefMode) => string;
  /** Dry run: rows — the per-invitation lines joined by newlines (may be empty). */
  plan: (rows: string) => string;
  /** Dry run: the invitation would be launched by this command. */
  planLaunch: (argv: string) => string;
  /** Dry run: the invitation would be refused with this code. */
  planRefuse: (code: string) => string;
  /** Dry run: the invitation is already in the registry in this state. */
  planAlready: (state: string) => string;
  /** Dry run: the checkout Orca would name at launch — not asked now. */
  planCheckout: (repository: string) => string;
  /** Dry run: had Orca no checkout, this address would be cloned into this directory. */
  planClone: (url: string, destination: string) => string;
  /** Dry run: had Orca no checkout, the clone would be refused with this code. */
  planNoClone: (code: string) => string;
  /** Dry run: the brief's place in argv. */
  planBrief: () => string;
  /** on --launcher: the description written in mind (seq — its node number, may be empty; holon — the holon of the work with agents, empty — the root). */
  describeWritten: (launcher: string, seq: string, holon: string) => string;
  /** on --launcher: the launcher name is longer than the description reading takes — the flag is not moved. */
  describeTooLong: (launcher: string, max: number) => string;
  /** on --launcher: this launcher's description already lies there — taken as it is. */
  describeTaken: (launcher: string, seq: string) => string;
  /** on --launcher: a new description is not written without models — the flag is not moved. */
  describeNoModel: (launcher: string) => string;
  /** on --launcher: the description did not read or write — the flag is not moved. */
  describeFailed: (launcher: string, why: string) => string;
  /** The name of the description's node in mind. */
  describeName: (launcher: string) => string;
  /** The reasoning of the description's write. */
  describeReason: () => string;
  /** The reasoning of a description the tact wrote itself (#14646). */
  registerReason: () => string;
  /** The tact wrote a launcher's description itself (seq may be empty). */
  registered: (launcher: string, seq: string, harnesses: string) => string;
  registerFailed: (launcher: string, why: string) => string;
  /** A status row: by whose word it is on, and how to turn it off. */
  statusBy: (by: "terminal" | "default" | "variable", off: string) => string;
  statusLaunchers: (names: string) => string;
  /** Harnesses absent from the default description: no careful mode can be set for them. */
  statusLeftOut: (harnesses: string) => string;
  /** One line of the seat's answer, once per machine. */
  defaultNotice: (off: string) => string;
}

const ORACLE_TOPOLOGY_EN = `In ${tool("oracle")} hold the first law "connections before text": make at most one sequential ${tool("oracle")} call per model turn (no parallel fan-out, keeping read/audit separate from write), ask for #N together with its affected links, relays, and neighbors (passing related #M references that ground links), and decompose new transitions into proper nodes and arrows rather than bloating a single #N card's prose.`;
const withCardRule = (brief: string) =>
  brief +
  " Ask for a decision with an ask card in this case before ending your turn. For a person, name their role and seat and include a recommendation. A channel reply cannot wake this run.";

/** A word of a command the user copies into a terminal: quoted when it carries a space or a sign. */
const shellWord = (s: string): string =>
  /^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replaceAll("'", "'\\''")}'`;

const HEADLESS_CONTINUITY_EN =
  "Do not start watchdog-exit (the orchestrator daemon wakes the session), do not arm multi-minute schedule timers (or poll subagents with repeated schedule timers without TimerCondition), and do not end the turn with an intermediate text summary while unblocked work remains: right after a partial line immediately call the next tool until the final ok outcome or a blocking ask card.";

export const ORCHESTRA: Readonly<Record<Lang, OrchestraWords>> = {
  en: {
    usage: () =>
      "usage: orchestra <on|off|status|step [--dry-run] [--only case/invite]|demands> [--realm <graph>]… [--auth-dir <dir>] [--lang en]\n--only requires exactly one --realm and positive case and invitation numbers.\n" +
      "       orchestra on --launcher <name> [--adapter bb|orca|bridge] [--harness <name>] [--model <id>]… [--limit N] [--host <machine>] — describes the launcher in mind unless one lies there\n" +
      "       orchestra on --notify <karta|@handle/graph#karta> — the role told once per change of an incomplete tact\n" +
      "       orchestra auto <on|off> — raised agents work without confirmations, or carefully; on is typed by the person at a terminal\n",
    noDaemon: () =>
      "the machine daemon is not running — the orchestrator lives by the daemon and its local entrance; raise a bridge (any harness session raises the daemon) and retry",
    doorSilent: () =>
      "the daemon's entrance did not answer in time — the daemon is alive but busy or older than orchestra; retry later",
    unknownOp: (op) => `orchestra: unknown op ${op}`,
    doorError: (message) => `the daemon's entrance answered with an error: ${message}`,
    notAdmitted: () =>
      "the machine has not admitted the orchestrator: consent is the human's — this same orchestra on typed at a terminal, or VERSTAK_ORCHESTRA=1 in the daemon's environment; an agent's shell (no terminal) gives none, and the flag is not moved",
    on: (realms) =>
      `the orchestrator is on${realms ? `, named boundary: ${realms}` : " (the boundary is the graphs of the machine's live agents)"}; the flag lies next to the grant`,
    onShortRealm: (realms) =>
      `the boundary is not taken: ${realms} — the short rN form does not ride the REST doors of the api (live probe: 404 "Realm not found"); name the graph by its full address — the owner's handle/slug from the list of graphs`,
    off: () =>
      "the orchestrator is off; raised agents live out their own path — the switching off itself extinguishes none",
    status: (on, realms, found, tact) =>
      on
        ? `on; named boundary: ${realms || "—"}${found ? `; graphs of the machine's live agents: ${found}` : " (plus the graphs of the machine's live agents)"}${tact ? `; tact: ${tact}` : ""}`
        : `off${tact ? `; tact: ${tact}` : ""}`,
    stepEmpty: () =>
      "the tact is empty: the orchestrator is off or the boundary is empty — no named graphs and no live places on the machine",
    step: (parts) => `the tact passed: ${parts}`,
    tactRealm: (realm, invites, signals, causes) =>
      `${realm}: invites ${invites}, signals ${signals}${causes ? ` (${causes})` : ""}`,
    stepReadError: (realm, why) =>
      `graph ${realm} did not read (${why}) — its cursor did not move, no stop of it went out; the other graphs are led as usual`,
    stepUnresolvedRealm: (realm, why) =>
      `the tact is refused: ${realm} — a live place's graph is named by its short form and the realm list does not resolve it (${why}); the boundary is incomplete, no cursor moved`,
    stepNoApi: () =>
      "the tact is refused: the api address is unknown — the daemon holds no live channel and no hold records; the channel (the connect answer) carries the api address, not the mcp server",
    stepGone: () =>
      "the tact commits nothing: the caller left before its end — the refusal has already been spoken, no cursor moved",
    tactOut: (realm, invites, signals, cursor, at) =>
      `${realm}: invites ${invites}, signals ${signals}, cursor ${cursor || "—"} (${at})`,
    tactFailed: (realm, code, at) => `graph ${realm} not read: ${code} (${at})`,
    notice: (failed) =>
      failed
        ? `the machine's orchestrator: the tact is incomplete — not read: ${failed}; their cursors hold, no stop of them goes out, the other graphs are led (orchestra status)`
        : "the machine's orchestrator: the tact is whole again — every graph of the boundary reads",
    onNotifyInvalid: (value) =>
      `--notify ${value} is not taken: name the role by its karta number or the full graph address and number, @handle/graph#number; the flag is not moved`,
    noticeUnsent: (target, why) =>
      `the word to role ${target} did not go out (${why}) — tried again next tact`,
    cloneOut: (repository, state, why, at) =>
      `clone of ${repository}: ${state}${why ? ` (${why})` : ""} (${at})`,
    lead: (lines) => `leading: ${lines}`,
    leadRow: (realm, room, invite, code) => `${realm} case ${room} invite ${invite}: ${code}`,
    legacyRun: (karta, state, at, tree) =>
      `a launch of an earlier build (role #${karta}, ${state}, ${at}) is not linked to its case — the bridge neither leads it nor clears its tree ${tree}, end that agent yourself`,
    legacyHeld: () =>
      "held: a launch of an earlier build may already have been raised by this invitation — call by a new one",
    caseRefused: (code) => `${code} (refused in the case)`,
    caseRefusedAlready: (code) => `${code} (refused in the case already)`,
    bbProjectHint: (name, root) =>
      `bb has no project for this checkout, add it yourself: bb project create --name ${shellWord(name)} --root ${shellWord(root)}`,
    bbHostHint: (file) =>
      `the bridge does not know which of bb's machines is this one: no file ${file}, and bb machine list --json does not name exactly one; start the bb app on this machine`,
    seatEnded: () => "seat_ended",
    dormant: (cursor) => `dormant, waiting after ${cursor || "journal start"}`,
    leadNotAdmitted: () =>
      "the flag lies, but the machine has not admitted the orchestrator (orchestra on typed at a terminal, or VERSTAK_ORCHESTRA=1 in the daemon's environment) — no agent is raised or extinguished",
    leadIncomplete: (errors) =>
      `the demands snapshot is incomplete (${errors}) — nothing raised or extinguished by it`,
    leadNoLaunchers: (why) =>
      `the launcher descriptions in mind did not read (${why}) — nothing is raised`,
    leadDescription: (what, code, nodes) =>
      `the launcher description ${what} in mind: ${code}${nodes ? ` (${nodes})` : ""} — nothing is raised by it`,
    leadRead: (at, minutes) =>
      `Launcher descriptions last read at ${at}. The bridge rechecks a pending call within ${minutes} min and other cards at the next reading.`,
    leadOrdersUnread: (why) =>
      `the account's orders did not read (${why}) — the next tact sees a stop on demand of a raised seat`,
    // Short: a long line reaches the terminal as a paste that is never sent (graph
    // @nks/nks-dev, nodes #9966, #13185).
    bbStandBrief: (cwd, spawnedFor) =>
      `When calling ${tool("stand")}, pass cwd=${JSON.stringify(cwd)} and spawned_for=${spawnedFor}.`,
    brief: (realm, _karta, room, _invite, narrowMode) =>
      narrowMode === "oracle_collab"
        ? `Methods oracle,work,collab: ${tool("stand")}, then ${tool("collab")} in ${room}.`
        : narrowMode === "oracle_case"
          ? `Methods oracle,work: ${tool("stand")}, then join ${room} via ${tool("case")}.`
          : narrowMode === "graph_collab"
            ? `Method collab: ${tool("stand")}, then ${tool("collab")} in ${room}.`
            : `Follow Start in ${realm}, then join case ${room} through ${tool("collab")}.`,
    dshBrief: (realm, karta, room, narrowMode) =>
      withCardRule(
        narrowMode === "oracle_collab"
          ? `verstak ${realm} #${karta} case ${room}. Immediately load the ${PRODUCT} skill and start with the methods oracle, work, and collab (\`methods/oracle.md\`, \`methods/work.md\`, \`methods/collab.md\`). If the harness plugin already took your seat at startup (the system prompt already names the taken seat), do not call ${tool("stand")} again for seating; otherwise call ${tool("stand")}(realm="${realm}", karta="#${karta}") once and never pass empty placeholders like spawned_for={invite:0,room:""}. Enter case ${room} in two separate ${tool("collab")} calls: (1) first call — enter (join) case ${room} and read the ledger summary and your open assignment card with its named subject theme/key (do not answer the card in the same call and do not call the oracle); (2) after confirming your seat is listed in the case members (if the first call timed out before join, join first), in a second ${tool("collab")} call accept (take) the assignment on its actual named subject theme/key from the ledger summary, restating the accepted scope and verification in your own words (never pass a numeric message ID [N] as a key string, do not repeat join, do not re-read full case history, and do not add a duplicate partial line). ${ORACLE_TOPOLOGY_EN} ${HEADLESS_CONTINUITY_EN}`
          : narrowMode === "oracle_case"
            ? `verstak ${realm} #${karta} case ${room}. Immediately load the ${PRODUCT} skill and start with the methods oracle and work (\`methods/oracle.md\`, \`methods/work.md\`). If the harness plugin already took your seat at startup (the system prompt already names the taken seat), do not call ${tool("stand")} again for seating; otherwise call ${tool("stand")}(realm="${realm}", karta="#${karta}") once (never pass empty placeholders like spawned_for={invite:0,room:""}), and join via ${tool("case")}(action="join", realm="${realm}", room="${room}"). ${ORACLE_TOPOLOGY_EN} ${HEADLESS_CONTINUITY_EN}`
            : narrowMode === "graph_collab"
              ? `verstak ${realm} #${karta} case ${room}. First take your seat by the door's Start (${tool("stand")}), follow the method collab (\`methods/collab.md\`), and enter case ${room} via ${tool("collab")}. ${HEADLESS_CONTINUITY_EN}`
              : `verstak ${realm} #${karta} case ${room}. Follow Start and join through ${tool("collab")}.`,
      ),
    bbParentBrief: () =>
      "The parent thread in BB only places this thread in its list: reports and questions go through your Verstak case, never through `bb thread tell`.",
    dshContinueSeat: (room, count, mode) =>
      withCardRule(
        `Resume the same seat for case ${room}. Read the ${count} waiting messages and handle your part in that case.${mode ? " Stay in " + mode + " mode." : ""}`,
      ),
    bbContinueCut: (room, mode) =>
      withCardRule(
        `Call continuation: bb unloaded this thread's runtime while your subagents or background commands ran — their work was cut and no result will come by itself. Take your same seat, check what they finished and bring your share in case ${room} to its outcome; wait for long work inside the turn.${mode ? " Stay in " + mode + " mode." : ""}`,
      ),
    childContinue: (room, child, n, mode) =>
      withCardRule(
        `Call continuation: entry [${n}] landed in case ${child}, which you opened under case ${room}. Take your same seat, read it and what is new in that case, accept the outcome or answer it, and bring your share in case ${room} on.${mode ? " Stay in " + mode + " mode." : ""}`,
      ),
    dshContinue: (room, n, narrowMode) =>
      withCardRule(
        narrowMode === "oracle_collab"
          ? `Call continuation (narrow mode — methods oracle, work, collab): case ${room} has a new entry [${n}] for you — ensure your seat via ${tool("stand")}, read the ledger summary, and record your share's outcome on the exact named key via ${tool("collab")}. ${ORACLE_TOPOLOGY_EN} ${HEADLESS_CONTINUITY_EN}`
          : narrowMode === "oracle_case"
            ? `Call continuation (narrow mode — methods oracle, work): case ${room} has a new entry [${n}] for you — ensure your seat via ${tool("stand")}, read the case via ${tool("case")}, and bring your share of the row to its outcome. ${ORACLE_TOPOLOGY_EN} ${HEADLESS_CONTINUITY_EN}`
            : narrowMode === "graph_collab"
              ? `Call continuation (method collab): case ${room} has a new entry [${n}] for you — ensure your seat via ${tool("stand")}, read the ledger summary, and bring your share to its outcome via ${tool("collab")}. ${HEADLESS_CONTINUITY_EN}`
              : `Call continuation: case ${room} has a new entry [${n}] for you — take your seat, read the case and bring your share to its line's outcome.`,
      ),
    plan: (rows) =>
      `dry run — nothing launched, ordered or moved (Orca not asked):${rows ? `\n${rows}` : " no invites"}`,
    planLaunch: (argv) => `would launch: ${argv}`,
    planRefuse: (code) => `would refuse: ${code}`,
    planAlready: (state) => `already in the registry: ${state}`,
    planCheckout: (repository) => `<orca checkout of ${repository}>`,
    planClone: (url, destination) =>
      `if Orca has no checkout — would clone ${url} into ${destination}`,
    planNoClone: (code) =>
      code === "cloning"
        ? "if Orca has no checkout — a clone is already running"
        : `if Orca has no checkout — would not clone: ${code}`,
    planBrief: () => "<brief>",
    describeWritten: (launcher, seq, holon) =>
      `the description of launcher ${launcher} written in mind${seq ? ` (#${seq})` : ""}` +
      (holon
        ? ` under the holon of the work with agents ${holon}`
        : " at the root: no single holon of the work with agents (holding slice:agents cards) was found — move it under one when there is"),
    describeTooLong: (launcher, max) =>
      `launcher name ${launcher} is longer than ${max} characters — the bridge would not take such a description; name it shorter, the flag is not moved`,
    describeTaken: (launcher, seq) =>
      `launcher ${launcher}: the existing description is taken from mind (${seq}), untouched — edit it there`,
    describeNoModel: (launcher) =>
      `no description of launcher ${launcher} in mind, and none is written without --model — name the models (--model <id>, any number); the flag is not moved`,
    describeFailed: (launcher, why) =>
      `the description of launcher ${launcher} did not read or write (${why}) — the flag is not moved`,
    describeName: (launcher) => `🚀 Agent launcher ${launcher}`,
    describeReason: () => "the human switched raising on with orchestra on --launcher",
    registerReason: () =>
      "the bridge wrote this machine's launcher with default values: it had no description of its own",
    registered: (launcher, seq, harnesses) =>
      `launcher ${launcher} written in mind${seq ? ` (#${seq})` : ""} with default values: ${harnesses}`,
    registerFailed: (launcher, why) =>
      `launcher ${launcher || "of this machine"} not written in mind (${why}) — tried again later`,
    statusBy: (by, off) =>
      `${
        by === "default"
          ? "on by default, the person did not switch it on themselves"
          : by === "terminal"
            ? "switched on by the person at a terminal"
            : `switched on by command, admitted by the variable ${envName("ORCHESTRA")}`
      }; to switch off: ${off}`,
    statusLaunchers: (names) => `launchers of this machine: ${names}`,
    statusLeftOut: (harnesses) =>
      `not in the default launcher: ${harnesses} — no careful permission mode can be set for them here, only the permission to work without confirmations raises them; Orca also needs a launcher's card of its own`,
    defaultNotice: (off) =>
      `Tell the person: the orchestrator is on by default on this machine — agents can raise other agents here by calling a role. To switch it off: ${off}`,
  },
};
