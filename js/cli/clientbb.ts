// The delivery's plugin in BB (graph @nks/nks-dev, node #14823). BB keeps its installed plugins in
// the `plugins` table of <data dir>/bb.db and nowhere else on disk: a plugin's own directory stays
// after its removal (observed on bb 0.52.0). The base is opened read-only. With a write-ahead log
// beside it BB runs or broke off, and the log has the latest rows; without one the file is whole and
// is opened as immutable, so that SQLite makes no file of its own next to it. The log's
// index (-shm) SQLite would make or mend even for a read-only connection: readonly_shm forbids it.
import { existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { BB_PLUGINS } from "../delivery/index.ts";
import { add, type Reading } from "./clientreading.ts";

interface Row {
  id?: unknown;
  root_dir?: unknown;
}

/** node:sqlite says it is experimental on every first use: not a word for doctor's reader. */
function quietly<T>(run: () => T): T {
  const said = process.emitWarning;
  process.emitWarning = () => {};
  try {
    return run();
  } finally {
    process.emitWarning = said;
  }
}

function rows(file: string): Row[] {
  return quietly(() => {
    const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
    const url = pathToFileURL(file);
    const logged = (statSync(`${file}-wal`, { throwIfNoEntry: false })?.size ?? 0) > 0;
    url.searchParams.set(logged ? "readonly_shm" : "immutable", "1");
    const db = new DatabaseSync(url, { readOnly: true });
    try {
      const marks = BB_PLUGINS.map(() => "?").join(", ");
      return db
        .prepare(`SELECT id, root_dir FROM plugins WHERE enabled = 1 AND id IN (${marks})`)
        .all(...BB_PLUGINS) as Row[];
    } finally {
      db.close();
    }
  });
}

export function readBb(r: Reading): void {
  const home = process.env.BB_DATA_DIR?.trim() || join(homedir(), ".bb");
  const place = r.place(home, ["bridge"]);
  const file = join(home, "bb.db");
  if (!existsSync(file)) return;
  try {
    for (const row of rows(file))
      add(place, "plugin", typeof row.root_dir === "string" ? row.root_dir : file, "bridge");
  } catch {
    r.fail(file, "sqlite"); // no node:sqlite in this runtime, a locked base or another schema
  }
}
