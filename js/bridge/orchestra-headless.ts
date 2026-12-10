// The headless harnesses of adapter bridge (graph @nks/nks-dev, node #12904): their offers, their
// readiness on this machine, the turn their events tell. The process they run in is the bridge's
// own, as dsh's (#10777): one row field, one observer, one sleep and one continuation for all —
// what differs per harness is here and in its HeadlessKind.
import { readFileSync } from "node:fs";
import { isAbsolute } from "node:path";

import { binOf } from "./orchestra-bin.ts";
import { AGY } from "./orchestra-headless-agy.ts";
import { CLAUDE } from "./orchestra-headless-claude.ts";
import { CODEX } from "./orchestra-headless-codex.ts";
import { PI } from "./orchestra-headless-pi.ts";
import {
  HEADLESS_NAMES,
  type HeadlessKind,
  type HeadlessName,
  type HeadlessSpec,
  type TurnRead,
} from "./orchestra-headless-types.ts";

export const HEADLESS: Record<HeadlessName, HeadlessKind> = {
  pi: PI,
  claude: CLAUDE,
  codex: CODEX,
  agy: AGY,
};

export const isHeadless = (harness: string): harness is HeadlessName =>
  (HEADLESS_NAMES as readonly string[]).includes(harness);

/** The prefix of a bridge-own run's codes: its headless harness, else dsh. */
export const ownTag = (r: { harness: string }): string =>
  isHeadless(r.harness) ? r.harness : "dsh";

/** Every bridge-own tag, for the codes read across harnesses. */
export const OWN_TAGS = ["dsh", ...HEADLESS_NAMES];

/** The offer's own keys; null — a broken offer (the description refuses whole). */
export function parseHeadless(
  harness: HeadlessName,
  offer: Record<string, unknown>,
): HeadlessSpec | null {
  const kind = HEADLESS[harness];
  const keys = ["models", "bin", ...kind.keys];
  if (Object.keys(offer).some((k) => !keys.includes(k))) return null;
  const b = offer.bin;
  if (b !== undefined && !(typeof b === "string" && isAbsolute(b.trim()))) return null;
  const extras = kind.extras(offer);
  if (!extras) return null;
  return { harness, bin: typeof b === "string" ? b.trim() : null, ...extras };
}

/** The binary and what the launch needs beside it, or the refusal's code. */
export function headlessReady(
  spec: HeadlessSpec,
): { bin: string; found: Record<string, string> } | { code: string } {
  const bin = binOf(spec.bin, spec.harness);
  if (!bin) return { code: `${spec.harness}_missing` };
  const got = HEADLESS[spec.harness].ready(spec);
  return "code" in got ? got : { bin, found: got.found };
}

/** The gates before the tree: the binary, what it needs, the model's form. */
export function headlessGate(spec: HeadlessSpec, model: string): { code: string } | null {
  const ready = headlessReady(spec);
  if ("code" in ready) return ready;
  return HEADLESS[spec.harness].model(model) ? null : { code: `${spec.harness}_model_invalid` };
}

/** What a headless run's event file said so far. */
export function headlessTurn(harness: HeadlessName, path: string): TurnRead {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return {};
  }
  const events: Record<string, unknown>[] = [];
  for (const line of text.split("\n"))
    try {
      const e = JSON.parse(line) as unknown;
      if (e && typeof e === "object" && !Array.isArray(e))
        events.push(e as Record<string, unknown>);
    } catch {
      /* a partial or foreign line */
    }
  return HEADLESS[harness].turn(events);
}
