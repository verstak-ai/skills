// One in-memory offer resolution for actual and dry tacts (#5042, #10096).
import { authorOf, listed, sameAccount } from "./orchestra-account.ts";
import { LAUNCHER_DEFAULTS } from "./orchestra-defaults.ts";
import { harnessRefusal } from "./orchestra-harnesses.ts";
import { inheritCall, platformCall } from "./orchestra-inherit.ts";
import { type Launcher, type Launchers } from "./orchestra-launchers.ts";
import { processGone } from "./orchestra-process-end.ts";
import { homeOf } from "./orchestra-raise-gates.ts";
import { markHolds } from "./orchestra-reap-absent.ts";
import { askedProfile } from "./orchestra-run-mode.ts";
import { LIVE, type Run } from "./orchestra-runs.ts";
import { temporaryMatches } from "./orchestra-temporary.ts";

type Row = Record<string, unknown>;
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const missing = (v: unknown): boolean => v === null || v === undefined;
/** A harness the description's own adapter raises (#10096): opencode under orca, dsh under bridge. */
const fits = (l: Launcher, h: string): boolean => harnessRefusal(l.adapter, h) === null;

/** The call names a launcher of this machine, a refused description's too. */
export const namedHere = (source: Row, ls: Launchers): boolean => {
  const launcher = text(source.launcher);
  return !!launcher && (ls.own.has(launcher) || ls.refused.some((r) => r.what === launcher));
};

export function resolveInvite(
  source: Row,
  ls: Launchers,
  runs: Record<string, Run>,
  /** Whether a description reaches a repository as its launch would (checkoutFor). */
  reach?: (l: Launcher, repository: string) => boolean,
): { row: Row; own: Launcher; choice?: string } | { code: string } {
  // The platform's call after a seat's end: our ended run's admission or nothing (#12741).
  if (platformCall(source)) {
    const inherited = inheritCall(source, runs);
    if ("code" in inherited) return inherited;
    source = inherited.row;
  }
  const caller = authorOf(source);
  if (!caller) return { code: "caller_unknown" };
  // callers first, by any basis the author has; own after it — an incomparable own refuses
  // as unknown only when no description names the author either.
  const self = sameAccount(caller, { id: ls.accountId ?? "", handle: ls.account });
  const allowed = (l: Launcher): boolean => listed(l.callers, caller) || self === true;
  const notAllowed = self == null ? "caller_unknown" : "caller_not_allowed";
  const launcher = text(source.launcher);
  let own: Launcher | undefined;
  let choice: string | undefined;
  if (!missing(source.launcher)) {
    own = launcher ? ls.own.get(launcher) : undefined;
    if (!own) {
      const broken = ls.refused.find((r) => r.what === launcher);
      return {
        code:
          broken?.code ??
          (launcher && ls.elsewhere.has(launcher) ? "host_elsewhere" : "launcher_unknown"),
      };
    }
    if (!allowed(own)) return { code: notAllowed };
  } else {
    const local = [...ls.own.values()];
    const admitted = local.filter(allowed);
    if (!admitted.length)
      return {
        code: local.length || self == null ? notAllowed : "launcher_missing",
      };
    let candidates = admitted.filter((l) => {
      const harnesses = missing(source.harness)
        ? Object.keys(l.harnesses)
        : [text(source.harness) ?? ""];
      return harnesses.some(
        (h) =>
          fits(l, h) &&
          l.harnesses[h] &&
          l.harnesses[h].models.length > 0 &&
          (missing(source.model) || l.harnesses[h].models.includes(text(source.model) ?? "")),
      );
    });
    // A description fits the role when it has a home for it or reaches the call's repository
    // the way the launch would (checkoutFor, Orca's checkouts included) — a home of an unrelated
    // role never blocks a launch the description can make (#10598).
    if (candidates.some((l) => l.homes !== undefined)) {
      const repository = text(source.repository);
      const matched = candidates.filter(
        (l) =>
          homeOf(l, String(source.realm), Number(source.karta)) ||
          (repository && (reach ? reach(l, repository) : !!l.checkouts[repository])),
      );
      if (matched.length || repository) candidates = matched;
      if (!candidates.length) return { code: "launcher_missing" };
    }
    // A single description can still explain an explicit invalid offer precisely; never replace it.
    if (!candidates.length && admitted.length === 1) own = admitted[0];
    else if (!candidates.length) {
      const named = text(source.harness) ?? "";
      const offering = admitted.find((l) => l.harnesses[named]);
      const fitting = admitted.some((l) => l.harnesses[named] && fits(l, named));
      return {
        code:
          !missing(source.harness) && !offering
            ? "harness_not_offered"
            : offering && !fitting
              ? (harnessRefusal(offering.adapter, named) ?? "harness_unsupported")
              : !missing(source.model)
                ? "model_not_offered"
                : "launcher_missing",
      };
    } else {
      candidates.sort((a, b) => {
        if (!a.auto !== !b.auto) return a.auto ? 1 : -1;
        if (a.seq !== undefined || b.seq !== undefined) return (b.seq ?? -1) - (a.seq ?? -1);
        return (Date.parse(b.recordedAt ?? "") || 0) - (Date.parse(a.recordedAt ?? "") || 0);
      });
      own = candidates[0];
      if (candidates.length > 1)
        choice = `launcher ${own.launcher} selected: newest description${own.seq === undefined ? "" : ` #${own.seq}`}`;
    }
  }
  const all = Object.keys(own.harnesses).filter((h) => fits(own, h));
  // The bridge's card widened by the permission still answers a call that names no harness by the
  // one it was written with (orchestra-widen.ts).
  const written = own.auto
    ? all.filter((h) => LAUNCHER_DEFAULTS.offers[own.adapter][h] !== undefined)
    : [];
  const harnesses = written.length === 1 ? written : all;
  if (missing(source.harness) && harnesses.length !== 1)
    return { code: harnesses.length ? "harness_ambiguous" : "harness_missing" };
  const harness = missing(source.harness) ? harnesses[0] : (text(source.harness) ?? "");
  const offer = own.harnesses[harness];
  if (!offer) return { code: "harness_not_offered" };
  const refused = harnessRefusal(own.adapter, harness);
  if (refused) return { code: refused };
  const models = [...new Set(offer.models)];
  if (missing(source.model) && models.length !== 1)
    return { code: models.length ? "model_ambiguous" : "model_missing" };
  const model = missing(source.model) ? models[0] : (text(source.model) ?? "");
  if (!models.includes(model)) return { code: "model_not_offered" };
  const asked = askedProfile(source.capabilities, own, harness);
  if ("code" in asked) return asked;
  // A role with a home in the description is raised there: the call needs no repository (#10598).
  if (
    !missing(source.repository) &&
    !text(source.repository) &&
    !homeOf(own, String(source.realm), Number(source.karta))
  )
    return { code: own.clone ? "clone_refused (no_repository)" : "no_checkout" };
  // A row whose terminal the local Orca calls gone holds no slot (#11685, orchestra-reap-absent.ts);
  // nor does a row whose process has ended, whatever its state (#12863).
  const live = Object.values(runs).filter(
    (r) => r.launcher === own.launcher && holdsSlot(r),
  ).length;
  if (live >= own.limit) return { code: "limit_reached" };
  const narrow = asked.profile ? { bb_capabilities: asked.profile } : {};
  return { own, row: { ...source, launcher: own.launcher, harness, model, ...narrow }, choice };
}

export const holdsSlot = (r: Run): boolean =>
  LIVE.includes(r.state) && !markHolds(r) && !processGone(r);

/** Registry rows store an absent repository as the empty string, unlike queue rows. */
export function resolveStored(
  key: string,
  r: Run,
  ls: Launchers,
  runs: Record<string, Run>,
): ReturnType<typeof resolveInvite> {
  if (r.tree?.temporary && !temporaryMatches(key, r)) return { code: "tree_identity_unverified" };
  return resolveInvite({ ...r, repository: r.repository || null }, ls, runs);
}
