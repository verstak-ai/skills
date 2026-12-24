// doctor's summary of the machine's clients (graph @nks/nks-dev, nodes #14823, #14824): one row per
// client of a closed list, present or not, and the same data under --json. Files say what is
// recorded; a live session comes from the daemon's snapshot when a daemon already runs, and is also
// proof of the program. A client that breaks its reader is `unread`, never the end of the report.
import { DOCTOR_CLIENTS, type DoctorClientsWords } from "../delivery/index.ts";
import {
  isAntigravityClient,
  isCodexClient,
  OPENCODE_CLIENT,
  PI_CLIENT,
} from "../shared/clients.ts";
import { words } from "../shared/lang.ts";
import { type SessionSnapshot } from "../shared/snapshot.ts";
import { readBb } from "./clientbb.ts";
import { readCodex } from "./clientcodex.ts";
import {
  readAntigravity,
  readClaudeCode,
  readClaudeDesktop,
  readCursor,
  readOpenCode,
  readWindsurf,
} from "./clientfiles.ts";
import { readDsh, readPi } from "./clientpackages.ts";
import { claudeStorePackage, type Program, programStands } from "./clientprograms.ts";
import { type Part, type PartName, Reading } from "./clientreading.ts";
import { machine } from "./status.ts";

/** Number of the --json contract: a new client, kind or key does not change it. */
const SCHEMA = 1;

export type ClientState = "absent" | "found" | "partial" | "connected" | "duplicate" | "unread";

export interface ClientRow {
  id: string;
  state: ClientState;
  parts: Part[];
  missing: PartName[];
  /** Which configuration lacks the part: Codex and dsh have several. */
  missing_at: { part: PartName; path: string }[];
  live: boolean | null;
  reason?: string;
}

interface Client {
  id: string;
  title: string;
  program: Program;
  read: (r: Reading) => void;
  /** Whether a daemon session is this client's. */
  session: (s: SessionSnapshot) => boolean;
  /** The handshake name was never observed: no such session says nothing. */
  guessed?: true;
}

const named =
  (is: (harness: string) => boolean) =>
  (s: SessionSnapshot): boolean =>
    is(s.harness);

const CLIENTS: Client[] = [
  {
    id: "claude-code",
    title: "Claude Code",
    program: { commands: ["claude"] },
    read: readClaudeCode,
    session: named((n) => n === "claude-code"),
  },
  {
    id: "codex",
    title: "Codex",
    program: {
      commands: ["codex"],
      mac: ["Codex.app", "ChatGPT.app/Contents/Resources/codex-cli"],
    },
    read: readCodex,
    session: named(isCodexClient),
  },
  {
    id: "opencode",
    title: "OpenCode",
    program: { commands: ["opencode"], mac: ["OpenCode.app"] },
    read: readOpenCode,
    session: named((n) => n === OPENCODE_CLIENT),
  },
  {
    id: "antigravity",
    title: "Antigravity",
    program: {
      commands: ["agy", "antigravity"],
      mac: ["Antigravity.app"],
      win: ["Programs/Antigravity/Antigravity.exe"],
    },
    read: readAntigravity,
    session: named(isAntigravityClient),
  },
  {
    // BB raises no bridge of its own: a session of any provider that runs for a BB thread is its life.
    id: "bb",
    title: "BB",
    program: { commands: ["bb"], mac: ["bb.app"] },
    read: readBb,
    session: (s) => !!s.bb_thread_id,
  },
  {
    id: "pi",
    title: "pi",
    program: { commands: ["pi"] },
    read: readPi,
    session: named((n) => n === PI_CLIENT),
  },
  {
    id: "dsh",
    title: "DeepSeek Harness (dsh)",
    program: { commands: ["dsh"] },
    read: readDsh,
    session: named((n) => n === "dsh-mcp-client"),
  },
  {
    id: "cursor",
    title: "Cursor",
    program: {
      commands: ["cursor", "cursor-agent"],
      mac: ["Cursor.app"],
      win: ["Programs/cursor/Cursor.exe"],
    },
    read: readCursor,
    session: named((n) => /cursor/i.test(n)),
    guessed: true,
  },
  {
    id: "windsurf",
    title: "Windsurf",
    program: {
      commands: ["windsurf"],
      mac: ["Windsurf.app"],
      win: ["Programs/Windsurf/Windsurf.exe"],
    },
    read: readWindsurf,
    session: named((n) => /windsurf/i.test(n)),
    guessed: true,
  },
  {
    id: "claude-desktop",
    title: "Claude Desktop",
    program: {
      commands: ["claude-desktop"],
      mac: ["Claude.app"],
      win: ["AnthropicClaude/claude.exe"],
    },
    read: readClaudeDesktop,
    session: named((n) => n === "claude-ai"),
  },
];

const dw = (): DoctorClientsWords => words(DOCTOR_CLIENTS);

/** null — no daemon answered with a snapshot: whether anybody lives is unknown. */
function liveOf(c: Client, sessions: SessionSnapshot[] | null): boolean | null {
  if (!sessions) return null;
  if (sessions.some((s) => s.attached && c.session(s))) return true;
  // An older daemon does not tell the BB thread of its sessions.
  if (c.id === "bb" && sessions.some((s) => s.bb_thread_id === undefined)) return null;
  return c.guessed ? null : false;
}

function rowOf(c: Client, sessions: SessionSnapshot[] | null): ClientRow {
  const r = new Reading();
  try {
    c.read(r);
  } catch {
    r.fail(r.places.at(-1)?.path ?? c.id, "format");
  }
  const live = liveOf(c, sessions);
  const parts = r.places.flatMap((p) => p.parts);
  const bridges = r.places.map((p) => p.parts.filter((x) => x.part === "bridge").length);
  const missing_at = r.places.flatMap((p) =>
    p.expects
      .filter((e) => !p.parts.some((x) => x.part === e))
      .map((part) => ({ part, path: p.path })),
  );
  const row = (state: ClientState, reason?: string): ClientRow => {
    const lacks = state === "absent" ? [] : missing_at;
    const missing = [...new Set(lacks.map((m) => m.part))];
    return {
      id: c.id,
      state,
      parts,
      missing,
      missing_at: lacks,
      live,
      ...(reason ? { reason } : {}),
    };
  };
  const stands =
    live === true ||
    programStands(c.program) ||
    (c.id === "claude-desktop" && claudeStorePackage() !== null);
  if (!stands) return row("absent");
  if (r.unread) return row("unread", dw().unread(r.unread.path, r.unread.why));
  if (bridges.some((n) => n > 1)) return row("duplicate");
  if (!bridges.some((n) => n > 0)) return row("found");
  return row(missing_at.length ? "partial" : "connected");
}

export async function clientRows(authDir: string): Promise<ClientRow[]> {
  const m = await machine(authDir);
  const sessions = m.snapshot_available ? m.sessions : null;
  return CLIENTS.map((c) => rowOf(c, sessions));
}

export async function clientsJson(authDir: string): Promise<string> {
  return JSON.stringify({ schema: SCHEMA, clients: await clientRows(authDir) }, null, 2);
}

export async function clientsReport(out: (s: string) => void, authDir: string): Promise<void> {
  const w = dw();
  out(w.header(CLIENTS.map((c) => c.title).join(", ")));
  const rows = await clientRows(authDir);
  for (const [i, row] of rows.entries()) {
    const said = [`  ${CLIENTS[i].title} [${row.id}]: ${row.state} — ${w.state(row.state)}`];
    if (row.reason) said.push(row.reason);
    if (row.parts.length)
      said.push(row.parts.map((p) => `${w.part(p.part)}: ${p.kind} ${p.path}`).join(", "));
    if (row.missing_at.length)
      said.push(w.missing(row.missing_at.map((m) => `${w.part(m.part)} (${m.path})`).join(", ")));
    if (row.id === "claude-desktop" && row.state !== "absent") said.push(w.desktopSkills());
    if (row.state !== "absent" || row.live) said.push(w.live(row.live));
    if (row.state !== "absent") said.push(w.section(row.id));
    out(said.join("; "));
  }
}
