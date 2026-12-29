// The gates of a call the bridge raises itself before its tree (#10777, #12904): the binary (and
// dsh's patch, pi's extension) on this machine, the model's form, the checkout — the
// description's checkouts or homes, else a folder agents stood in (orchestra-stood.ts), since Orca
// is never asked for such a call — and its cover.
import { dshReady, type DshSpec, modelPatch } from "./orchestra-dsh.ts";
import { headlessGate } from "./orchestra-headless.ts";
import type { HeadlessSpec } from "./orchestra-headless-types.ts";
import type { Launcher } from "./orchestra-launchers.ts";
import { checkoutFor, coverRefusal, homeOf } from "./orchestra-raise-gates.ts";
import { stoodCheckouts } from "./orchestra-stood.ts";

type Row = Record<string, unknown>;

/** The harness's own gate: a refusal's code, or null. */
const ownGate = (spec: DshSpec | HeadlessSpec, model: string): { code: string } | null => {
  if ("harness" in spec) return headlessGate(spec, model);
  const got = dshReady(spec);
  if ("code" in got) return got;
  return modelPatch(model) ? null : { code: "dsh_model_invalid" };
};

export async function dshCheckout(
  own: Launcher,
  spec: DshSpec | HeadlessSpec,
  row: Row,
  short: (name: string) => Promise<string | null>,
): Promise<{ worktree: string; repository: string } | { code: string }> {
  const refused = ownGate(spec, String(row.model).trim());
  if (refused) return refused;
  const realm = String(row.realm),
    karta = Number(row.karta);
  const repository = String(row.repository ?? "").trim();
  const home = homeOf(own, realm, karta);
  if (!home && !repository) return { repository, worktree: "" };
  const stood = await stoodCheckouts(own, realm, repository, short);
  const worktree = checkoutFor(own, repository, stood, home);
  if (typeof worktree !== "string") return worktree;
  const uncovered = await coverRefusal(worktree, realm, karta, short, !!home);
  return uncovered ? { code: uncovered } : { worktree, repository };
}
