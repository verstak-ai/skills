// Offline cutover probe (graph @nks/nks-dev, node #15409). Run with Node 22.18+
// from the checkout after syncing the core. Optional arguments: JSON captures,
// one complete request, response, error or event per file. Never print values.
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { orchestraServe } from "../js/bridge/orchestra.ts";
import { standTool } from "../js/bridge/standtool.ts";
import { SPAWN_LINE, SPAWNED_FOR } from "../js/delivery/index.ts";
import { firstLineSpawn, launchEnvelope, parseSpawn } from "../js/shared/spawned-for.ts";

function count(value) {
  if (value && typeof value === "object")
    return Object.entries(value).reduce((n, [k, v]) => n + count(k) + count(v), 0);
  if (typeof value !== "string") return 0;
  for (;;) {
    const decoded = value.replace(/%([a-f\d]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
    if (decoded === value) break;
    value = decoded;
  }
  return value.match(/[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}|(?<![a-f\d])[a-f\d]{32}(?![a-f\d])/gi)?.length ?? 0;
}

function check(step, run) {
  try {
    const [ok, output] = run();
    const hits = count(output);
    console.log(`${step}: contract=${ok ? "pass" : "fail"} uuid=${hits}`);
    if (!ok || hits) process.exitCode = 1;
  } catch (e) {
    console.log(`${step}: unexpected refusal, uuid=${count(e.message)}`);
    process.exitCode = 1;
  }
}

const id = randomUUID();
const compact = id.replaceAll("-", "");
if (count({ [id]: [{ url: `/case/%25${compact.charCodeAt(0).toString(16)}${compact.slice(1)}` }] }) !== 2)
  throw new Error("capture scanner failed its control");

const pair = { room: 42, invite: 7 };
check("stand.spawned_for", () => {
  const schema = standTool().inputSchema.properties.spawned_for;
  const valid = ["room", "invite"].every((key) => {
    const field = schema.properties[key];
    return schema.required.includes(key) && field.type === "integer" &&
      field.minimum === 1 && field.maximum === Number.MAX_SAFE_INTEGER;
  });
  return [valid && schema.additionalProperties === false && !/uuid/i.test(JSON.stringify(schema)), schema];
});
check("stand.pair", () => {
  const result = parseSpawn(pair, "r5");
  return [result.realm === "r5" && result.room === pair.room && result.invite === pair.invite, result];
});
for (const [index, room] of [id, compact, undefined, "42", 0, -1, 1.5, 2 ** 53].entries()) {
  check(`stand.refusal[${index}]`, () => {
    try {
      return [false, parseSpawn({ room, invite: 7 }, "r5")];
    } catch (e) {
      return [e.message === SPAWNED_FOR.en.invalid(), e.message];
    }
  });
}
// Read the public demands projection: the internal row carries room as a string.
const realms = ["r5", "r6"];
const server = createServer((req, res) => {
  const realm = realms.find((r) => req.url.endsWith(`/${r}/invites`));
  const items = realm ? [{ realm, room_seq: 42, entry_id: 7, karta_seq: 48 }] : [];
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ items }));
});
const home = mkdtempSync(join(tmpdir(), "public-demands-"));
let snapshot;
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const serve = orchestraServe(home, {
    base: () => `http://127.0.0.1:${server.address().port}`,
    realms: () => realms,
    token: () => "fixture",
  });
  snapshot = await serve("demands", realms);
} finally {
  server.close();
  rmSync(home, { recursive: true, force: true });
}
for (const realm of realms) {
  check(`${realm}.demand`, () => {
    const rows = snapshot.demands.start.filter((row) => row.realm === realm);
    const [row] = rows;
    return [snapshot.ok && rows.length === 1 && row.room_seq === 42 && row.invite === 7 &&
      !("room" in row) && !("room_id" in row), snapshot.demands];
  });
  check(`${realm}.prompt`, () => {
    const envelope = JSON.stringify(launchEnvelope(realm, String(pair.room), pair.invite));
    const result = firstLineSpawn(`${SPAWN_LINE} ${envelope} Join the case.`);
    return [result?.pair.realm === realm && result.pair.room === 42 && result.pair.invite === 7, result];
  });
}
for (const [i, file] of process.argv.slice(2).entries())
  check(`capture[${i}]`, () => [true, JSON.parse(readFileSync(file, "utf8"))]);
