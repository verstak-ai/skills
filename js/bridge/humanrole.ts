// Whether a card or a word goes to a human (graph @nks/nks-dev, nodes #14811, #14835): told by the
// addressee, not by the kind of the call. A receiver — `@handle` without a seat's name — is a
// human's; a role is one by its kind: the owner's (svatantra) or a guest's (agantuka). A kind not
// read in time counts as a human's: a spare stop is cheaper than a rule not given.
import { scoped } from "../shared/scope.ts";
import { normKarta } from "./names.ts";
import { rolesHave } from "./owner.ts";

const HUMAN_KINDS = "svatantra,agantuka";
const HUMAN_WORDS = new Set(["me", "realm-owner"]);
const KIND_MS = 1500;
/** A role does not change its kind during a session. */
const known = scoped(() => new Map<string, boolean>());

async function humanRole(realm: unknown, karta: unknown): Promise<boolean> {
  const k = normKarta(karta);
  if (HUMAN_WORDS.has(k)) return true;
  if (k === "agent") return false;
  if (!/^\d+$/.test(k)) return true;
  const key = `${String(realm ?? "")}|${k}`;
  const had = known.get(key);
  if (had !== undefined) return had;
  const read = rolesHave(realm, k, HUMAN_KINDS)
    .then((r) => (typeof r === "string" ? null : (known.set(key, r), r)))
    .catch(() => null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((r) => (timer = setTimeout(() => r(null), KIND_MS)));
  const got = await Promise.race([read, late]);
  clearTimeout(timer);
  return got ?? true;
}

/** The addressee of a call that stagesOfCall names "human". */
export async function goesToHuman(args: Record<string, unknown>): Promise<boolean> {
  if (/^@[^:\s]+$/.test(String(args.standing ?? "").trim())) return true;
  const roles = (Array.isArray(args.karta) ? args.karta : String(args.karta ?? "").split(","))
    .map((k) => String(k).trim())
    .filter(Boolean);
  if (!roles.length) return true;
  return (await Promise.all(roles.map((k) => humanRole(args.realm, k)))).some(Boolean);
}
