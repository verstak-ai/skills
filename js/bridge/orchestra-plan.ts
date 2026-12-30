// `orchestra step --dry-run` (graph @nks/nks-dev, nodes #8202, #5042; case №4050 [85]): one
// tact read and judged as the leading tact would — the same demands snapshot, the human's
// launcher descriptions, the registry — and said row by row: launched with this argv, or
// refused with this code. Nothing acts: no Orca launch or checkout call (a checkout it would name is
// said as such, the cover of a checkout the description maps is read), no cursor, registry
// or orders cursor written, no stop order. Neither the flag nor the machine's consent is
// needed: it is the look before switching on. The caller reads Orca's version and schema.
import { ORCHESTRA, type OrchestraWords } from "../delivery/index.ts";
import { RUNTIME_PREFIX } from "../delivery/product.ts";
import { words } from "../shared/lang.ts";
import { limitedUntil, RATE_LIMIT } from "../shared/provider-limit.ts";
import { autoPermitted } from "./orchestra-auto.ts";
import { inheritsAuto } from "./orchestra-auto-inherit.ts";
import { bbBin } from "./orchestra-bb.ts";
import { cloneTarget } from "./orchestra-clone.ts";
import { runtimeOver, specOf } from "./orchestra-cloning.ts";
import { readDemands } from "./orchestra-demands.ts";
import type { OrchestraAnswer } from "./orchestra-door.ts";
import { dshReady } from "./orchestra-dsh.ts";
import { headlessReady } from "./orchestra-headless.ts";
import { type Launchers, readLaunchers } from "./orchestra-launchers.ts";
import { legacyOf } from "./orchestra-legacy-runs.ts";
import { publicHomes } from "./orchestra-names.ts";
import { type OnlyInvite, selectInvite } from "./orchestra-only.ts";
import { type DefaultScope, outsideDefault, passNew } from "./orchestra-pass.ts";
import { planLine } from "./orchestra-plan-line.ts";
import { checkoutFor, coverRefusal, homeOf } from "./orchestra-raise-gates.ts";
import { accountOfLaunchers, refusedAlready } from "./orchestra-refuse.ts";
import { resolveInvite } from "./orchestra-resolve.ts";
import { roleRefusal } from "./orchestra-role.ts";
import { readClones, readRuns, runKey } from "./orchestra-runs.ts";
import { stoodCheckouts, stoodOf } from "./orchestra-stood.ts";
import { realmShort, stepTact, tactBoundary } from "./orchestra-tact.ts";
import { unclearLaunch } from "./orchestra-unclear.ts";

const w = (): OrchestraWords => words(ORCHESTRA);
const ORCA = "orca";

export async function planTact(
  authDir: string,
  base: string,
  token: string | null,
  mcpUrl: string,
  requested: string[],
  boundary: string[],
  only?: OnlyInvite,
  own?: () => Promise<string | null>,
  scope: DefaultScope = null,
): Promise<OrchestraAnswer> {
  if (!base || !token) return { ok: false, said: w().stepNoApi() };
  if (!requested.length) return { ok: true, said: w().stepEmpty() };
  // A selected call is judged on exactly what its execution reads (orchestra-only.ts): the named
  // graph's snapshot under the same boundary check — no other graph is read or can refuse it.
  if (only) return planResolved(authDir, base, token, mcpUrl, requested, boundary, scope, only);
  return stepTact(
    authDir,
    base,
    token,
    boundary,
    undefined,
    async (reads, bounded, _gone, _invited, names) => {
      // The names as the api reads them (#8200); a graph the tact already named failed is
      // left out here, the rest are judged (#8202).
      const named = await tactBoundary(base, token, requested, own);
      const known = new Set(names.failed.map((f) => f.realm));
      const unnamed = named.failed.find((f) => !known.has(f.realm));
      if (unnamed)
        return { said: [w().stepUnresolvedRealm(unnamed.realm, unnamed.code)], hold: true };
      const read = new Set(reads.map((r) => r.realm));
      const realms = named.realms.filter((r) => read.has(r) || !bounded.includes(r));
      const result = await planResolved(authDir, base, token, mcpUrl, realms, bounded, scope, only);
      return { said: [result.said], hold: !result.ok };
    },
    true,
    own,
  );
}

async function planResolved(
  authDir: string,
  base: string,
  token: string,
  mcpUrl: string,
  realms: string[],
  boundary: string[],
  scope: DefaultScope,
  only?: OnlyInvite,
): Promise<OrchestraAnswer> {
  if (!realms.length) return { ok: true, said: w().plan("") };
  const short = realmShort(base, token);
  const demands = await readDemands(base, token, realms, boundary);
  if (!demands.complete)
    return {
      ok: false,
      said: w().leadIncomplete(demands.errors.map((e) => `${e.source}:${e.code}`).join(", ")),
    };
  const selected = only ? selectInvite(demands.start, only) : null;
  if (selected && "code" in selected) return { ok: false, said: String(selected.code) };
  let ls: Launchers;
  try {
    ls = await publicHomes(await readLaunchers(mcpUrl, token), short);
  } catch (e) {
    return { ok: false, said: w().leadNoLaunchers((e as Error).message) };
  }
  // Nothing is written here: what the first acting reading would inherit is only counted on.
  const inherits = await inheritsAuto(authDir, mcpUrl, token, ls).catch(() => false);
  const permitted = (): boolean => autoPermitted(authDir) || inherits === true;
  // A copy: the launches judged here take their limit slots in it, never on disk.
  const runs = structuredClone(readRuns(authDir));
  const clones = readClones(authDir);
  const legacy = await legacyOf(authDir, base, short);
  const rows = ls.refused.map((r) => w().leadDescription(r.what, r.code, r.nodes?.join(", ")));
  const account = accountOfLaunchers(ls);
  for (const source of selected ? [selected] : demands.start) {
    if (outsideDefault(source, scope)) continue;
    let row = source;
    const realm = String(row.realm);
    const room = String(row.room);
    const invite = Number(row.invite);
    const say = (what: string): number => rows.push(w().leadRow(realm, room, invite, what));
    // Nothing is posted: a refusal of ours with this code already in the case is said so.
    const refuse = (code: string): number =>
      say(
        w().planRefuse(
          refusedAlready(source, code, account, authDir, base)
            ? w().caseRefusedAlready(code)
            : code,
        ),
      );
    const key = runKey(realm, room, invite);
    const had = runs[key];
    if (had) {
      say(w().planAlready(had.state));
      continue;
    }
    if (legacy.holds(source)) {
      say(w().planRefuse(w().legacyHeld()));
      continue;
    }
    if (unclearLaunch(source, runs)) {
      refuse("launch_unclear");
      continue;
    }
    const roleWhy = await roleRefusal(base, token, row, Object.values(runs));
    if (roleWhy) {
      refuse(roleWhy);
      continue;
    }
    // Orca and bb are not asked for checkouts in a dry run: their descriptions are judged able to name the checkout.
    const stood = await stoodOf(ls, realm, String(row.repository ?? "").trim(), short);
    const resolved = resolveInvite(
      row,
      ls,
      runs,
      (l, repo) =>
        l.adapter === "orca" ||
        l.adapter === "bb" ||
        typeof checkoutFor(l, repo, stood(l)) === "string",
    );
    if ("code" in resolved) {
      refuse(resolved.code);
      continue;
    }
    const may = passNew(resolved.row, ls, scope, permitted);
    if ("code" in may) {
      refuse(may.code);
      continue;
    }
    if (limitedUntil(authDir, resolved.row.harness, resolved.row.model)) {
      refuse(RATE_LIMIT);
      continue;
    }
    if (resolved.choice) say(resolved.choice);
    row = resolved.row;
    const own = resolved.own;
    const repository = String(row.repository ?? "").trim();
    const home = homeOf(own, realm, Number(row.karta));
    // A dsh or headless call is never Orca's (#10777, #12904): the description's checkouts or
    // homes, else a folder agents stood in.
    const offer = own.harnesses[String(row.harness).trim()];
    const dsh = !!(offer.dsh ?? offer.headless);
    const ready = offer.dsh
      ? dshReady(offer.dsh)
      : offer.headless
        ? headlessReady(offer.headless)
        : offer.bb
          ? bbBin(offer.bb.bin)
            ? null
            : { code: "bb_missing" }
          : null;
    if (ready && "code" in ready) {
      refuse(ready.code);
      continue;
    }
    const temporary = !home && !repository;
    const got = temporary
      ? { code: "temporary" }
      : checkoutFor(
          own,
          repository,
          dsh
            ? await stoodCheckouts(own, realm, repository, short)
            : () => ({ code: offer.bb ? "bb" : ORCA }),
          home,
        );
    if (typeof got === "string") {
      const uncovered = await coverRefusal(got, realm, Number(row.karta), short, !!home);
      if (uncovered) {
        refuse(uncovered);
        continue;
      }
    } else if (got.code === ORCA) {
      // Whether Orca knows the repository is not asked. One rule: the checkout Orca would name
      // is judged as there — the only case the tact launches in (it looks for a checkout before
      // any clone, even after a failed one), so the call takes its limit slot; what comes
      // without that checkout — clone, refusal, the clone in flight — is said as conditional.
      if (own.clone) {
        const kept = clones[repository];
        const c = cloneTarget(own.clone, repository);
        if (kept && runtimeOver(kept)) say(w().planNoClone("clone_failed (clone_timeout)"));
        else if (kept?.state === "cloning") say(w().planNoClone("cloning"));
        else if (kept?.state === "failed" && kept.spec === specOf(own))
          say(w().planNoClone(`clone_failed_before (${kept.why})`));
        else if ("code" in c) say(w().planNoClone(c.code));
        else say(w().planClone(c.url, c.destination));
      }
    } else if (!temporary && got.code !== "bb") {
      refuse(got.code);
      continue;
    }
    const worktree = temporary
      ? `/tmp/${RUNTIME_PREFIX}-<run>`
      : `<own detached tree of ${repository}>`;
    const harness = String(row.harness).trim();
    const model = String(row.model).trim();
    runs[key] = {
      realm,
      room,
      invite,
      karta: Number(row.karta),
      launcher: own.launcher,
      harness,
      model,
      repository,
      worktree,
      state: "launched",
      at: new Date().toISOString(),
    };
    say(w().planLaunch(planLine(w(), own, harness, worktree, model, may.pass.mode)));
  }
  return { ok: true, said: w().plan(rows.join("\n")) };
}
