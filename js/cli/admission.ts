// Whether this very file may go home (#14570, @nks/nks-dev): a release build whose bytes are the ones
// its tag published. Judged before the first write, so a refusal leaves the machine as it was.
import { readFileSync } from "node:fs";

import { errorMessage } from "../bridge/errors.ts";
import { selfPath } from "../bridge/homealign.ts";
import { homeState } from "../bridge/homelay.ts";
import { assertPublished, NotPublished } from "../bridge/published.ts";
import { releaseFileUrl } from "../bridge/skillcatchup-manifest.ts";
import { BRIDGE_FILE, BRIDGE_SKILL, type RefusalCode, SKILL_SET } from "../delivery/index.ts";
import { homeBridgePath } from "../shared/home.ts";
import { homeLedgerPath, readHomeLedger } from "../shared/homeledger.ts";
import { releaseBuild, VERSION } from "../shared/version.ts";
import { EXIT, type Needs } from "./installsay.ts";
import { NODE_MIN } from "./shim.ts";

export class Refused extends Error {
  readonly code: RefusalCode;
  readonly path: string;
  readonly why: string;
  constructor(code: RefusalCode, path = "", why = "") {
    super(code);
    this.code = code;
    this.path = path;
    this.why = why;
  }
}

/** Per refusal: the exit code and what is needed. */
export const REFUSAL: Readonly<Record<RefusalCode, [exit: number, needs: Needs]>> = {
  usage: [EXIT.usage, "usage"],
  node: [EXIT.person, "node"],
  dev_build: [EXIT.failed, "release"],
  not_published: [EXIT.failed, "release"],
  other_bytes: [EXIT.failed, "release"],
  manifest: [EXIT.failed, "retry"],
  network: [EXIT.failed, "network"],
  home_link: [EXIT.person, "person"],
  home_foreign: [EXIT.person, "person"],
  record: [EXIT.person, "person"],
  busy: [EXIT.failed, "retry"],
  write: [EXIT.failed, "person"],
};

export async function admit(): Promise<Buffer> {
  const { node, bun } = process.versions;
  if (!bun && Number.parseInt(node, 10) < NODE_MIN) throw new Refused("node", "", `Node ${node}`);
  const page = `https://github.com/${SKILL_SET}/releases/latest`;
  if (!releaseBuild()) throw new Refused("dev_build", page);
  const body = readFileSync(selfPath());
  try {
    await assertPublished(VERSION, BRIDGE_FILE, body);
  } catch (e) {
    const why = errorMessage(e);
    const file = releaseFileUrl(VERSION, `skills/${BRIDGE_SKILL}/scripts/${BRIDGE_FILE}`);
    if (e instanceof NotPublished) throw new Refused("other_bytes", file, `v${VERSION}`);
    if (why === "release_not_published") throw new Refused("not_published", page, `v${VERSION}`);
    // What the manifest itself is wrong with is named by a bare code; the rest is the way to it.
    if (/^[a-z_]+(: .*)?$/.test(why)) throw new Refused("manifest", "", why);
    throw new Refused("network", "", why);
  }
  return body;
}

/** The person's own things in the bridge's place, and a record that cannot be read. */
export function assertHome(body: Buffer): void {
  try {
    readHomeLedger();
  } catch {
    throw new Refused("record", homeLedgerPath());
  }
  const state = homeState(VERSION, body);
  if (state === "link") throw new Refused("home_link", homeBridgePath());
  if (state === "foreign") throw new Refused("home_foreign", homeBridgePath());
}

/** A failure of the writer itself, told as the refusal it is. */
export function writerRefusal(e: unknown, path: string): Refused {
  const why = errorMessage(e);
  if (why.startsWith("writer_busy")) return new Refused("busy", path, why);
  if (why.startsWith("install_record")) return new Refused("record", homeLedgerPath());
  return new Refused("write", path, why);
}
