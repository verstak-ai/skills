// Raising half of the tact (#7517, #9968–#9970): unchanged shared gates before either adapter.
import { ORCHESTRA, type OrchestraWords } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { limitedUntil, RATE_LIMIT } from "../shared/provider-limit.ts";
import { execRuntime } from "./exec-launch.ts";
import { execHost } from "./exec-preflight.ts";
import { autoPermitted } from "./orchestra-auto.ts";
import { modeLine } from "./orchestra-auto-words.ts";
import { bbProjects, bbReady } from "./orchestra-bb.ts";
import { bbGate, type BbSeen } from "./orchestra-bb-gate.ts";
import { cloneFound, cloneTaken, cloneTurn, specOf } from "./orchestra-cloning.ts";
import { dshCheckout } from "./orchestra-dsh-gate.ts";
import { dormantShare } from "./orchestra-dsh-reinvite.ts";
import { judgedRows } from "./orchestra-judged.ts";
import type { Launcher, Launchers } from "./orchestra-launchers.ts";
import { AUTO_WITHDRAWN, NEEDS_AUTO } from "./orchestra-modes.ts";
import { type CheckoutOf, orcaCheckouts, orcaReady } from "./orchestra-orca.ts";
import { type DefaultScope, OUTSIDE_DEFAULT, outsideDefault, passNew } from "./orchestra-pass.ts";
import { checkoutFor, coverRefusal, homeOf } from "./orchestra-raise-gates.ts";
import { namedHere, resolveInvite } from "./orchestra-resolve.ts";
import { type Run, runKey } from "./orchestra-runs.ts";
import { startRun } from "./orchestra-start.ts";
import { stoodOf } from "./orchestra-stood.ts";
import { type Take } from "./orchestra-take.ts";
import { unclearLaunch } from "./orchestra-unclear.ts";

export { checkoutFor, coverRefusal } from "./orchestra-raise-gates.ts";
const w = (): OrchestraWords => words(ORCHESTRA);
type Row = Record<string, unknown>;

/** What a call asks of the tact before any description is read: nothing — it runs here already or
 * lies outside the default; the word of a sleeping share; a raise. */
export function callTurn(
  source: Row,
  runs: Record<string, Run>,
  scope: DefaultScope,
): "none" | "share" | "raise" {
  const key = runKey(String(source.realm), String(source.room), Number(source.invite));
  if (runs[key] || outsideDefault(source, scope)) return "none";
  return dormantShare(source, runs) ? "share" : "raise";
}

const shareRow = (source: Row): string =>
  w().leadRow(String(source.realm), String(source.room), Number(source.invite), "dormant_share");

/** The rows of a tact that raises nothing: the sleeping shares, and the calls judged before. */
export const quietRows = (
  authDir: string,
  start: Row[],
  runs: Record<string, Run>,
  scope: DefaultScope,
): string[] =>
  start.flatMap((source) => {
    const turn = callTurn(source, runs, scope);
    if (turn === "share") return [shareRow(source)];
    return turn === "raise" ? judgedRows(authDir, [source], runs) : [];
  });

export async function raiseRows(
  authDir: string,
  start: Row[],
  ls: Launchers,
  runs: Record<string, Run>,
  short: (name: string) => Promise<string | null>,
  role: (row: Row) => Promise<string | null>,
  /** Only the default switched the orchestrator on: its graphs, and a call that names no launcher of
   * this machine and fits none is passed by without a word (#14646); null — the person's word. */
  scope: DefaultScope,
  gone?: { gone: boolean },
  take?: Take,
  /** A refusal before the take named in the call's case (#12929): the tact line's code. */
  refuse?: (source: Row, code: string) => Promise<string>,
  /** Told of each call this machine did not raise and why (orchestra-judged.ts). */
  judged?: (
    source: Row,
    code: string,
    silent: boolean,
    hint?: string,
    limitedModel?: string,
  ) => void,
): Promise<string[]> {
  const said: string[] = [];
  let ready: string | null | undefined;
  let orca: CheckoutOf | string | undefined;
  const bb: BbSeen = {};
  let bbVersionSaid = false;
  for (const source of start) {
    if (gone?.gone) break;
    const turn = callTurn(source, runs, scope);
    if (turn === "none") continue;
    const realm = String(source.realm),
      room = String(source.room),
      invite = Number(source.invite);
    const key = runKey(realm, room, invite);
    const no = async (code: string, hint = "", limitedModel?: string): Promise<void> => {
      const why = refuse ? await refuse(source, code) : code;
      said.push(w().leadRow(realm, room, invite, hint ? `${why} — ${hint}` : why));
      judged?.(source, code, false, hint, limitedModel);
    };
    if (turn === "share") {
      said.push(shareRow(source));
      continue;
    }
    if (unclearLaunch(source, runs)) {
      await no("launch_unclear");
      continue;
    }
    const unasked = !!scope && !namedHere(source, ls);
    const notOurs = async (code: string): Promise<void> => {
      if (unasked) judged?.(source, code, true);
      else await no(code);
    };
    const roleWhy = await role(source);
    if (roleWhy) {
      await notOurs(roleWhy);
      continue;
    }
    // Homes narrow the choice by who reaches the call's repository as the launch would — Orca's
    // or bb's own checkouts included, read only when a description carries homes (#10598).
    const homes = [...ls.own.values()].some((l) => l.homes !== undefined);
    if (homes && orca === undefined && [...ls.own.values()].some((l) => l.adapter === "orca"))
      orca = await orcaCheckouts();
    if (homes && bb.projects === undefined) {
      const bbDesc = [...ls.own.values()].find((l) => l.adapter === "bb");
      if (bbDesc) {
        const firstSpec = Object.values(bbDesc.harnesses).find((h) => h.bb)?.bb;
        const br = await bbReady(firstSpec ?? { bin: bbDesc.bin });
        if ("bin" in br) bb.projects = await bbProjects(br.bin);
      }
    }
    const stood = homes
      ? await stoodOf(ls, realm, String(source.repository ?? "").trim(), short)
      : null;
    const reach = (l: Launcher, repository: string): boolean =>
      typeof checkoutFor(
        l,
        repository,
        l.adapter === "orca" && typeof orca === "function"
          ? orca
          : l.adapter === "bb" && typeof bb.projects === "object"
            ? bb.projects.checkouts
            : (stood?.(l) ?? (() => ({ code: "no_checkout" }))),
      ) === "string";
    const resolved = resolveInvite(source, ls, runs, homes ? reach : undefined);
    if ("code" in resolved) {
      await notOurs(resolved.code);
      continue;
    }
    const may = passNew(resolved.row, ls, scope, () => autoPermitted(authDir));
    if ("code" in may) {
      // A chosen description this machine cannot raise carefully: the person has to hear of it.
      if (may.code === NEEDS_AUTO) await no(may.code, modeLine(authDir));
      else await notOurs(may.code);
      continue;
    }
    const until = limitedUntil(authDir, resolved.row.harness, resolved.row.model);
    if (until) {
      await no(RATE_LIMIT, new Date(until).toISOString(), String(resolved.row.model));
      continue;
    }
    if (resolved.choice) said.push(w().leadRow(realm, room, invite, resolved.choice));
    const { row, own } = resolved;
    const start = async (repo: string, tree: string, bbProject?: string): Promise<string> => {
      const got = await startRun(
        authDir,
        may.pass,
        row,
        own,
        repo,
        tree,
        runs,
        key,
        short,
        gone,
        take,
        bbProject,
      );
      // No row left to speak for a call already taken (its tree was not laid): the case is told,
      // and the refusal returns the call to the queue (#13826).
      if (runs[key] || !refuse || got === OUTSIDE_DEFAULT || got === AUTO_WITHDRAWN) return got;
      const why = await refuse(source, got);
      judged?.(source, got, false);
      return why;
    };
    const offer = own.harnesses[String(row.harness).trim()];
    if (offer.bb) {
      const got = await bbGate(own, offer.bb, row, short, bb, (v) => {
        if (!bbVersionSaid) {
          bbVersionSaid = true;
          said.push(`bb ${v}`);
        }
      });
      if (gone?.gone) break;
      if ("code" in got) await no(got.code, got.hint);
      else
        said.push(
          w().leadRow(realm, room, invite, await start(got.repository, got.worktree, got.project)),
        );
      continue;
    }
    const bridged = offer.dsh ?? offer.headless;
    if (bridged) {
      // Adapter bridge (#10096, #10777, #12904): the bridge raises dsh or a headless harness
      // itself — Orca is never asked, its checkout neither, and need not be on the machine.
      const got = await dshCheckout(own, bridged, row, short);
      if (gone?.gone) break;
      if ("code" in got) await no(got.code);
      else said.push(w().leadRow(realm, room, invite, await start(got.repository, got.worktree)));
      continue;
    }
    ready =
      ready === undefined ? await orcaReady((version) => said.push(`Orca ${version}`)) : ready;
    if (ready) {
      await no(ready);
      continue;
    }
    if (own.harnesses[String(row.harness).trim()].exec && !execHost(own.host)) {
      await no("exec_host_unverified");
      continue;
    }
    // Exec must refuse a remote/unknown runtime before cloning as well as before create.
    if (own.harnesses[String(row.harness).trim()].exec && !(await execRuntime())) {
      await no("exec_runtime_unverified");
      continue;
    }
    const repository = String(row.repository ?? "").trim();
    const home = homeOf(own, realm, Number(row.karta));
    if (!home && !repository) {
      said.push(w().leadRow(realm, room, invite, await start(repository, "")));
      continue;
    }
    orca = orca === undefined ? await orcaCheckouts() : orca;
    const find = (): ReturnType<typeof checkoutFor> =>
      checkoutFor(
        own,
        repository,
        typeof orca === "string" ? () => ({ code: orca as string }) : orca!,
        home,
      );
    let worktree = find();
    if (!home && typeof worktree !== "string" && worktree.code === "no_checkout" && own.clone) {
      const spec = specOf(own);
      const turn = await cloneTurn(authDir, own.clone, spec, repository, gone);
      if (turn === "gone") break;
      if (turn !== "cloned") {
        await no(turn);
        continue;
      }
      orca = await orcaCheckouts();
      worktree = find();
      const lost =
        typeof orca === "string" ||
        (typeof worktree !== "string" && worktree.code === "no_checkout");
      const why = cloneTaken(authDir, repository, spec, !lost);
      if (why) worktree = { code: why };
    }
    if (typeof worktree !== "string") {
      await no(worktree.code);
      continue;
    }
    cloneFound(authDir, repository);
    const uncovered = await coverRefusal(worktree, realm, Number(row.karta), short, !!home);
    if (uncovered) {
      await no(uncovered);
      continue;
    }
    if (gone?.gone) break;
    said.push(w().leadRow(realm, room, invite, await start(repository, worktree)));
  }
  return said;
}
