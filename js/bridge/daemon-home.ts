// The daemon follows the published home copy, never another thin client's unordered hash
// (graph @nks/nks-dev, node #13266). The ledger can catch up after the file was already there.
import { statSync } from "node:fs";

import { homeBridgePath } from "../shared/home.ts";
import { homeLedgerPath, readHomeLedger } from "../shared/homeledger.ts";
import { compareVersions } from "../shared/semver.ts";
import { blobHash } from "../shared/skilltree.ts";
import { buildOfBytes, releaseBuildIn, VERSION, versionIn } from "../shared/version.ts";
import { BUILD } from "./build.ts";
import { standing } from "./homewriter.ts";

export function homeCheck(handover: (file: string, why: string) => Promise<void>): () => void {
  let seen = "";
  return () => {
    const home = homeBridgePath();
    try {
      const st = statSync(home);
      const ledger = statSync(homeLedgerPath(), { throwIfNoEntry: false });
      const stamp = `${st.ino}:${st.size}:${st.mtimeMs}:${ledger?.ino}:${ledger?.mtimeMs}`;
      if (stamp === seen) return;
      const body = standing(home);
      if (!body || body === "other") return;
      const text = body.toString("utf8");
      const v = versionIn(text);
      if (v && compareVersions(v, VERSION) > 0) {
        void handover(home, `the home copy is v${v}, this daemon v${VERSION}`);
      } else if (v === VERSION && releaseBuildIn(text)) {
        const target = buildOfBytes(v, body);
        if (target !== BUILD) {
          const record = readHomeLedger();
          if (!record.kept?.includes(home) && record.files[home]?.sha === blobHash(body))
            void handover(home, `published ${target} replaces ${BUILD}`);
        }
      }
      seen = stamp;
    } catch {
      // An unreadable home or incomplete installation gives no authority to hand over.
    }
  };
}
