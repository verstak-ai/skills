// Where the bridge raises when a description of adapter bridge names no checkout at all — as the
// one written by default does (graph @nks/nks-dev, nodes #14646, #10096): bb and Orca know their
// projects, the bridge knows the folders agents of this machine stood in. A hold record names the
// folder and the seat's graph; the folder of the call's own graph whose origin is the call's
// repository serves, a linked worktree by its main checkout. One — raised there; none or two —
// refused as before. Nothing is read from the graph.
import { existsSync } from "node:fs";
import { basename, dirname } from "node:path";

import { holdRecordsWhere } from "./holdrecord.ts";
import type { Launcher, Launchers } from "./orchestra-launcher-types.ts";
import { type CheckoutOf, remoteKey, run } from "./orchestra-orca.ts";
import { sshRepository } from "./orchestra-remote.ts";
import { treePath } from "./orchestra-tree-path.ts";

const hostFolded = (r: string): string => {
  const i = r.indexOf("/");
  return i < 0 ? r : r.slice(0, i).toLowerCase() + r.slice(i);
};

async function git(cwd: string, args: string[]): Promise<string> {
  const res = await run(args, 5_000, "git", cwd);
  return res.code === 0 ? res.out.trim() : "";
}

/** The main checkout a folder belongs to and its origin's repository; null — not a checkout. */
async function checkoutOf(cwd: string): Promise<{ path: string; repository: string } | null> {
  const common = await git(cwd, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  if (basename(common) !== ".git") return null;
  const url = await git(cwd, ["config", "--get", "remote.origin.url"]);
  if (!url) return null;
  const ssh = await sshRepository(url, run);
  if (ssh && typeof ssh !== "string") return null;
  return { path: treePath(dirname(common)), repository: hostFolded(ssh ?? remoteKey(url)) };
}

/** The folder found for each description of adapter bridge, as the choice of a description asks it
 * (orchestra-resolve.ts): beside a card with homes a card that reaches nothing is left out. */
export async function stoodOf(
  ls: Launchers,
  realm: string,
  repository: string,
  canon: (name: string) => Promise<string | null>,
): Promise<(l: Launcher) => CheckoutOf> {
  const found = new Map<Launcher, CheckoutOf>();
  for (const l of ls.own.values())
    if (l.adapter === "bridge") found.set(l, await stoodCheckouts(l, realm, repository, canon));
  return (l) => found.get(l) ?? (() => ({ code: "no_checkout" }));
}

/** The checkouts a call of this graph may be raised in; the description's own map or homes are
 * older than the search and leave nothing to it. */
export async function stoodCheckouts(
  own: Launcher,
  realm: string,
  repository: string,
  canon: (name: string) => Promise<string | null>,
): Promise<CheckoutOf> {
  const none: CheckoutOf = () => ({ code: "no_checkout" });
  if (!repository || own.homes || Object.keys(own.checkouts).length) return none;
  const folders = new Set<string>();
  for (const r of holdRecordsWhere((x) => !!x.cwd && existsSync(x.cwd))) {
    const graph = r.realm.startsWith("@") ? r.realm : await canon(r.realm);
    if (graph === realm && r.cwd) folders.add(r.cwd);
  }
  const want = hostFolded(repository);
  const paths = new Set<string>();
  for (const cwd of folders) {
    const got = await checkoutOf(cwd);
    if (got?.repository === want) paths.add(got.path);
  }
  if (!paths.size) return none;
  return paths.size > 1 ? () => ({ code: "ambiguous_checkout" }) : () => ({ path: [...paths][0] });
}
