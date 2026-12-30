// Current named residues stay visible even when automatic raising is OFF (#7517, #8202).
import { CHILDREN, ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { modeStatus } from "./orchestra-auto-words.ts";
import { pulsesNow } from "./orchestra-children.ts";
import { defaultStatus } from "./orchestra-default-words.ts";
import type { OrchestraAnswer } from "./orchestra-door.ts";
import { dshFailure } from "./orchestra-dsh-proc.ts";
import { readOrchestraFlag } from "./orchestra-flag.ts";
import { REREAD_MS } from "./orchestra-judged.ts";
import { caseNo, told } from "./orchestra-legacy-row.ts";
import { legacyLine, unboundRow } from "./orchestra-legacy-runs.ts";
import { readClones, readRuns } from "./orchestra-runs.ts";
import { SEAT_UNREAD } from "./orchestra-seat-whole.ts";
import { tactStateOf } from "./orchestra-tact.ts";

export function orchestraStatus(authDir: string, discovered: string[]): OrchestraAnswer {
  const w = words(ORCHESTRA),
    flag = readOrchestraFlag(authDir),
    tact = tactStateOf(authDir);
  const lines = Object.entries(tact.realms).map(([realm, t]) =>
    w.tactOut(realm, t.invites, t.signals, t.cursor ?? "", t.at),
  );
  // An incomplete tact is loud: the graphs it did not read, their codes and its time (#8202).
  for (const f of tact.failed ?? []) lines.push(w.tactFailed(f.realm, f.code, f.at));
  if (tact.unsent) lines.push(w.noticeUnsent(tact.unsent.target, tact.unsent.why));
  for (const [repo, c] of Object.entries(readClones(authDir)))
    lines.push(w.cloneOut(repo, c.state, c.why ?? "", c.at));
  const led = [...(tact.cards ?? []), ...(tact.lead ? [tact.lead] : [])];
  if (led.length) lines.push(w.lead(told(led.join("; ")))); // an earlier build's words lie there till a tact
  if (tact.read && (tact.cards?.length || tact.hanging))
    lines.push(w.leadRead(tact.read, Math.ceil(REREAD_MS / 60_000)));
  for (const r of Object.values(readRuns(authDir))) {
    if (unboundRow(r)) {
      lines.push(legacyLine(r));
      continue;
    }
    if (r.seat_unread && r.state !== "ended")
      lines.push(w.leadRow(r.realm, caseNo(r), r.invite, SEAT_UNREAD));
    if (r.state === "dormant") {
      lines.push(
        w.leadRow(r.realm, caseNo(r), r.invite, w.dormant(String(r.dormant?.cursor ?? ""))),
      );
      continue;
    }
    // A dsh run gone wrong after its session stays said after its tree goes (#10777).
    const failed = r.state === "ended" ? dshFailure(r) : undefined;
    if (failed && r.tree?.state !== "retained") {
      lines.push(w.leadRow(r.realm, caseNo(r), r.invite, failed));
      continue;
    }
    if (!r.tree || r.tree.state === "removed") continue;
    if (r.tree.state === "ready" && r.state !== "ambiguity" && r.state !== "ended") continue;
    // A tree kept for what it holds is said with its path and whether its client is gone (#11099).
    if (r.tree.state === "retained") {
      const gone =
        r.closed === "client_exited"
          ? `, client_exited${r.process_end ? ` (${r.process_end.kind})` : ""}`
          : "";
      const why = r.tree.why ?? "tree_retained";
      lines.push(w.leadRow(r.realm, caseNo(r), r.invite, `${why}: ${told(r.tree.path)}${gone}`));
      continue;
    }
    lines.push(
      w.leadRow(
        r.realm,
        caseNo(r),
        r.invite,
        r.tree.why ??
          r.why ??
          (r.tree.state === "ready" && r.state === "ended"
            ? "tree_cleanup_pending"
            : `tree_${r.tree.state}_unverified`),
      ),
    );
  }
  const pulse = pulsesNow().map(([lead, units]) =>
    words(CHILDREN).status(lead, units.map(words(CHILDREN).unit).join("; ")),
  );
  const named = flag?.realms ?? [];
  const found = [...new Set(discovered)].filter((r) => !named.includes(r));
  return {
    ok: true,
    said: [
      w.status(!!flag?.on, named.join(", "), found.join(", "), lines.join("; ")),
      ...pulse,
      ...defaultStatus(authDir),
      ...modeStatus(authDir),
    ].join("\n"),
  };
}
