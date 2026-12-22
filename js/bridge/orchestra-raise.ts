// Raising half of the tact (#7517, #9968–#9970): unchanged shared gates before either adapter.
import { ORCHESTRA, type OrchestraWords } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { execRuntime } from "./exec-launch.ts";
import { execHost } from "./exec-preflight.ts";
import { type BbProjects, bbProjects, bbReady } from "./orchestra-bb.ts";
import { cloneFound, cloneTaken, cloneTurn, specOf } from "./orchestra-cloning.ts";
import { dshCheckout } from "./orchestra-dsh-gate.ts";
import { dormantShare } from "./orchestra-dsh-reinvite.ts";
import type { Launcher, Launchers } from "./orchestra-launchers.ts";
import { type CheckoutOf, orcaCheckouts, orcaReady } from "./orchestra-orca.ts";
import { checkoutFor, coverRefusal, homeOf } from "./orchestra-raise-gates.ts";
import { resolveInvite } from "./orchestra-resolve.ts";
import { type Run, runKey } from "./orchestra-runs.ts";
import { startRun } from "./orchestra-start.ts";
import { type Take } from "./orchestra-take.ts";

export { checkoutFor, coverRefusal } from "./orchestra-raise-gates.ts";
const w = (): OrchestraWords => words(ORCHESTRA);
type Row = Record<string, unknown>;

export async function raiseRows(
  authDir: string,
  start: Row[],
  ls: Launchers,
  runs: Record<string, Run>,
  canon: (name: string) => Promise<string | null>,
  role: (row: Row) => Promise<string | null>,
  gone?: { gone: boolean },
  take?: Take,
  /** A refusal before the take named in the call's case (#12929): the tact line's code. */
  refuse?: (source: Row, code: string) => Promise<string>,
): Promise<string[]> {
  const said: string[] = [];
  let ready: string | null | undefined;
  let orca: CheckoutOf | string | undefined;
  let bbProjs: BbProjects | string | undefined;
  let bbVersionSaid = false;
  for (const source of start) {
    if (gone?.gone) break;
    const realm = String(source.realm),
      room = String(source.room),
      invite = Number(source.invite);
    const key = runKey(realm, room, invite);
    if (runs[key]) continue;
    const no = async (code: string): Promise<void> => {
      said.push(w().leadRow(realm, room, invite, refuse ? await refuse(source, code) : code));
    };
    if (dormantShare(source, runs)) {
      said.push(w().leadRow(realm, room, invite, "dormant_share"));
      continue;
    }
    const roleWhy = await role(source);
    if (roleWhy) {
      await no(roleWhy);
      continue;
    }
    // Homes narrow the choice by who reaches the call's repository as the launch would — Orca's
    // or bb's own checkouts included, read only when a description carries homes (#10598).
    const homes = [...ls.own.values()].some((l) => l.homes !== undefined);
    if (homes && orca === undefined && [...ls.own.values()].some((l) => l.adapter === "orca"))
      orca = await orcaCheckouts();
    if (homes && bbProjs === undefined) {
      const bbDesc = [...ls.own.values()].find((l) => l.adapter === "bb");
      if (bbDesc) {
        const firstSpec = Object.values(bbDesc.harnesses).find((h) => h.bb)?.bb;
        const br = await bbReady(firstSpec ?? { bin: bbDesc.bin });
        if ("bin" in br) bbProjs = await bbProjects(br.bin);
      }
    }
    const reach = (l: Launcher, repository: string): boolean =>
      typeof checkoutFor(
        l,
        repository,
        l.adapter === "orca" && typeof orca === "function"
          ? orca
          : l.adapter === "bb" && typeof bbProjs === "object"
            ? bbProjs.checkouts
            : () => ({ code: "no_checkout" }),
      ) === "string";
    const resolved = resolveInvite(source, ls, runs, homes ? reach : undefined);
    if ("code" in resolved) {
      await no(resolved.code);
      continue;
    }
    if (resolved.choice) said.push(w().leadRow(realm, room, invite, resolved.choice));
    const { row, own } = resolved;
    const start = (repo: string, tree: string, bbProject?: string): Promise<string> =>
      startRun(authDir, row, own, repo, tree, runs, key, canon, gone, take, bbProject);
    const offer = own.harnesses[String(row.harness).trim()];
    if (offer.bb) {
      const br = await bbReady(offer.bb, (v) => {
        if (!bbVersionSaid) {
          bbVersionSaid = true;
          said.push(`bb ${v}`);
        }
      });
      if ("code" in br) {
        await no(br.code);
        continue;
      }
      bbProjs ??= await bbProjects(br.bin);
      const repository = String(row.repository ?? "").trim();
      const home = homeOf(own, realm, Number(row.karta));
      const worktree = checkoutFor(
        own,
        repository,
        typeof bbProjs === "string" ? () => ({ code: bbProjs as string }) : bbProjs.checkouts,
        home,
      );
      if (typeof worktree !== "string") {
        await no(worktree.code);
        continue;
      }
      const uncovered = await coverRefusal(worktree, realm, Number(row.karta), canon, !!home);
      if (uncovered) {
        await no(uncovered);
        continue;
      }
      if (gone?.gone) break;
      const project =
        typeof bbProjs === "object" ? bbProjs.projectOf(worktree, repository) : "proj_personal";
      said.push(w().leadRow(realm, room, invite, await start(repository, worktree, project)));
      continue;
    }
    const bridged = offer.dsh ?? offer.headless;
    if (bridged) {
      // Adapter bridge (#10096, #10777, #12904): the bridge raises dsh or a headless harness
      // itself — Orca is never asked, its checkout neither, and need not be on the machine.
      const got = await dshCheckout(own, bridged, row, canon);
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
    const uncovered = await coverRefusal(worktree, realm, Number(row.karta), canon, !!home);
    if (uncovered) {
      await no(uncovered);
      continue;
    }
    if (gone?.gone) break;
    said.push(w().leadRow(realm, room, invite, await start(repository, worktree)));
  }
  return said;
}
