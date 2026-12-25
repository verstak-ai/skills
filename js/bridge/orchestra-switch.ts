// Enabling policy is independent of observing a client already launched (#7514).
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import type { OrchestraNet } from "./orchestra.ts";
import { modeLine } from "./orchestra-auto-words.ts";
import { ensureLauncher, launcherSpecOf } from "./orchestra-describe.ts";
import type { OrchestraAnswer, OrchestraExtra } from "./orchestra-door.ts";
import {
  changeOrchestraFlag,
  envAdmitted,
  NOTIFY,
  type OrchestraFlag,
  readOrchestraFlag,
  writeOrchestraFlag,
} from "./orchestra-flag.ts";

export async function switchOrchestra(
  authDir: string,
  net: OrchestraNet | undefined,
  op: "on" | "off",
  realms: string[],
  extra?: OrchestraExtra,
): Promise<OrchestraAnswer> {
  const w = words(ORCHESTRA);
  if (op === "off") {
    writeOrchestraFlag(authDir, { on: false, realms: [] });
    net?.changed?.();
    return { ok: true, said: w.off() };
  }
  const terminal = extra?.consent === true;
  const admitted = (prior: OrchestraFlag | null): boolean => {
    const widens = realms.some((r) => !(prior?.on ? prior.realms : []).includes(r));
    // The default is no person's word: it admits neither another graph nor a launcher of the
    // caller's own making (#14646, #14655).
    const describes = prior?.consent?.by === "default" && !!extra?.launcher;
    return envAdmitted() || terminal || (!!prior?.consent && !widens && !describes);
  };
  if (!admitted(readOrchestraFlag(authDir))) return { ok: false, said: w.notAdmitted() };
  const short = realms.filter((r) => /^r\d+$/i.test(r.trim()));
  if (short.length) return { ok: false, said: w.onShortRealm(short.join(", ")) };
  const asked = extra?.notify;
  if (asked !== undefined && (typeof asked !== "string" || !NOTIFY.test(asked.trim())))
    return { ok: false, said: w.onNotifyInvalid(String(asked)) };
  const spec = launcherSpecOf(extra?.launcher);
  let described = "";
  if (spec)
    try {
      described = await ensureLauncher(net?.mcp?.() ?? "", net?.token() ?? null, spec);
    } catch (e) {
      return { ok: false, said: (e as Error).message };
    }
  let named: string[] = [];
  // Judged anew over what lies there now: a refusal given while mind was asked stands.
  const laid = changeOrchestraFlag(authDir, (prior) => {
    if (!admitted(prior)) return null;
    named = [...new Set([...(prior?.on ? prior.realms : []), ...realms])];
    const notify = typeof asked === "string" ? asked.trim() : prior?.on ? prior.notify : undefined;
    const consent = terminal
      ? { by: "terminal" as const, at: new Date().toISOString() }
      : prior?.consent;
    return {
      on: true,
      realms: named,
      ...(consent ? { consent } : {}),
      ...(notify ? { notify } : {}),
    };
  });
  if (!laid) return { ok: false, said: [described, w.notAdmitted()].filter(Boolean).join("\n") };
  net?.changed?.();
  const said = [described, w.on(named.join(", ")), modeLine(authDir)];
  return { ok: true, said: said.filter(Boolean).join("\n") };
}
