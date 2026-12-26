// Local observer only (#15112, graph @nks/nks-dev).
import { readFileSync } from "node:fs";

import { addressPattern, buckets, configure, observation } from "../bridge/place-journal-store.ts";
import { authDirFromEnv } from "../shared/standings.ts";
import { machine } from "./status.ts";

export async function runJournal(args: string[]) {
  const root = authDirFromEnv();
  const [action, observer, role] = args;
  try {
    const files = buckets(root);
    if (action === "read" && args.length === 1) {
      for (const path of files) process.stdout.write(readFileSync(path));
      return;
    }
    if (
      action === "on" &&
      observer &&
      addressPattern.test(observer) &&
      args.length <= 3 &&
      (role === undefined || /^[1-9]\d*$/.test(role))
    ) {
      const matches = (await machine(root)).sessions.filter(
        (s) =>
          s.attached &&
          s.server &&
          s.places.some(
            (p) => p.primary && p.standing_id && p.address === observer && !p.satellite_of,
          ),
      );
      const server = matches[0]?.server;
      if (matches.length !== 1 || !server) throw new Error("observer");
      configure(root, { observer, server, role: role ?? null });
    } else if (action === "off" && args.length === 1) configure(root, null);
    else if (action !== "status" || args.length !== 1) throw new Error("usage");
    const o = observation(root);
    process.stdout.write(
      JSON.stringify(
        o ? { enabled: true, observer: o.observer, role: o.role } : { enabled: false },
      ) + "\n",
    );
  } catch {
    process.stderr.write("journal: on @handle:name [role] | off | status | read\n");
    process.exitCode = 1;
  }
}
