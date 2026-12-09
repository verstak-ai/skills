---
name: align-harness-surfaces
description: "Reference for align, autonomous and the delegation roles: where each harness reads instructions and fires automation — Claude Code, Codex, OpenCode, pi — the ritual plugin template, and what to do when a subagent's entry or the bridge does not come up. Load when one of those points here; not a task of its own."
---

# Harness surfaces: where the rituals actually land

The **rituals** (start, push, merge, memory guard) are carried by the delivery from the repository's cover; the align method (**align**) puts the pointer and the guard where the repository holds them (the table). Harness file paths are not interchangeable; never write a config format you are guessing at.

| Harness | Reads | Pointer file needed | Automation surface |
|---|---|---|---|
| Claude Code | `CLAUDE.md` | **yes**: `CLAUDE.md` = `@AGENTS.md` | start, push, merge — the delivery plugin's hooks by the cover; the memory guard and the `AskUserQuestion` refusal — the plugin's hooks by the binding; a `.claude/settings.json` `deny` where the person wants it committed (**align**, Step 4, `The blocking question tool`) |
| Codex CLI | `AGENTS.md` | no | `hooks.json` in CODEX_HOME, not wired by align; the rituals are `AGENTS.md` prose |
| OpenCode | `AGENTS.md` | no | the delivered plugin by the cover — the rituals and the guard; `question` — the plugin refuses it under our binding; the project policy in `.opencode/opencode.json` or `.jsonc` where the person wants it committed, by hand (**align**, Step 4, `The blocking question tool`) |

Detect — the one rule for which harness is used here (the blocking question tool's plugin layers and live check follow it too, its project layers don't, **align**, Step 4): `.claude/` or the plugin cache → Claude Code; `.opencode/` or a root `opencode.json` / `opencode.jsonc` → OpenCode; `.codex/` or `~/.codex/` → Codex; or the person says they run it. What align itself writes is no sign, being its own output: its nine role files by name in `.claude/agents/` and `.opencode/agents/` (Step 6), the memory guard and the `AskUserQuestion` deny in `.claude/settings.json`, the `question` policy in `.opencode/opencode.json` or `.jsonc` (Step 4). Anything else there — another suite's entry or file — is a sign. The harness set a run establishes goes into the holon's `harnesses` attr beside `repository` (comma-separated: `claude-code`, `opencode`, `codex`); a later run reads it there and reuses it unless a new sign or the person's word changes it, then rewrites it. Take every one present through the table.

**The start ritual everywhere:** one message, word for word the same in every harness (the delivery's start word; a hand-written hook of an older delivery copies it), whose first sentence asks for the verstak skill (`/verstak`) and its `Start` section before any other action, then the cover's addresses: `graph`, `holon` and `agent_role`; no person's role is in it — the agent asks the human who launched the session. Without a wireable start surface (Codex), the template's opening paragraph says it. Sign: a fresh session loads `verstak` before its first graph call.

## Claude Code

Reads `CLAUDE.md`, hence the `@AGENTS.md` pointer (Step 7). The plugin's own hooks speak the start (startup, resume, clear), push and merge (after Bash) and the turn's end on a watch (Stop); a hook of the repository's own on the same event and matcher silences that kind. The memory guard stays committed in `.claude/settings.json` (Step 4, shapes in `align-hooks`): a plugin hook's blocking exit is not yet observed. `AskUserQuestion` has two refusal layers, the plugin's `PreToolUse` hook and the `deny` in `.claude/settings.json` `permissions`; where each answers, and the live check that takes the cover to `16` or holds it at `15`: Step 4, `The blocking question tool`. Role files: `.claude/agents/` (`align-delegation`).

### A subagent's entry and tool set

- **A run on its own bridge** has its own session and seat `<caller's seat>.sub-<N>` (short idle window, no restore from disk) and signs its own writes. The brief carries the caller's seat (`@handle:name`, as the board prints it) and the karta to stand under.
- **`disallowedTools` strips the caller's inherited bridges**: a `leave` through the wrong `verstak_*` set takes the caller out of its case. List the graph servers' prefixes (plus the user's own entry names if they differ); the file's own server stays.

**The entry** (`mcpServers` + `disallowedTools`, after `model` in each role block of `align-delegation`) is identical in all nine except the name `verstak-sub-<role>`. One form for every OS (no variable expansion in `args`, no `sh` on Windows): `node` builds the path from `os.homedir()`, so one form serves every machine. It works only whole: `--` keeps `--satellite` from `node`, and `process.argv.splice(1,0,p)` puts the bridge in `argv[1]` so it sees the flag. `node` must be on `PATH`. Unverified on Windows: report whether the first Windows run came up. `doctor` names older forms (`sh -c`, an absolute path) and prints the entry under `TODO:` in its "subagents" section, indented six spaces; unindent it and replace the old `mcpServers` and `disallowedTools`.

**Tool set per role.** Claude Code sends every tool schema whole on every request (a full server list costs tens of thousands of tokens). `--tools a,b,c`, last in `args` after `--satellite`, names the whole set, `verstak_stand` always included; a tool outside it is refused out loud, so add a needed tool rather than drop the flag. Every bridge hides `verstak_channel`'s `mint`, `connect`, `sessions`; `register` and `revoke` stay. **Use `--tools` only with a bridge that knows it**: an older one exits on it (`doctor`: "home bridge older than the --tools flag"). `doctor` keeps a `--tools` tail in the block it prints.

**The entry needs a home bridge that knows `--satellite`**: an older one exits on the flag, leaving no graph tools. Update first (`node ~/.verstak-bridge/verstak-bridge.mjs update`). A flag, not an environment variable, so an old bridge fails loudly instead of silently taking the session's seat.

### When a subagent's entry fails

The entry itself and its rules: `A subagent's entry and tool set` above; the role blocks: `align-delegation`, `Claude Code`.

- **Where the entry doesn't come up at all**: an agent of a plugin, an untrusted folder (the trust dialog not accepted), `--strict-mcp-config`, `--bare` or `--safe-mode`, remote mode, a corporate MCP config — the subagent has no graph tools there.

**Bridge didn't come up: run `doctor` first.** A subagent reports no graph tools, or its run failed with an API 400 about `input_schema` → run `node ~/.verstak-bridge/verstak-bridge.mjs doctor` from the project directory and do the `TODO:` lines of its "subagents" section. It checks: a uniquely named own entry; the command runs on this OS; the bridge exists; `disallowedTools` strips the caller's bridges; the folder is trusted; the machine is logged in; a probe satellite answered; the API accepts the tools' schemas (a top-level `anyOf`/`oneOf`/`allOf` is named; the MCP server's operator fixes it). Repeat until no `TODO:` remains, then relaunch. Involve the user only where `doctor` says to (login, trust dialog, waiting for the server).

## Codex CLI

**Reads `AGENTS.md` natively; no pointer file.** It merges every `AGENTS.md` from the project root to the cwd over `~/.codex/AGENTS.md` (which does not configure agent behaviour, Step 1). `AGENTS.override.md` beats `AGENTS.md` in its directory: for machine-local notes, never committed.

**Align does not wire Codex hooks** (Step 4): they are machine-local; `AGENTS.md`'s opening paragraph and **code-work** carry the rituals. The `project` hook source has an unobserved path; observe it before wiring there. Below is for repairing existing hooks; a `SessionStart` there carries the start message.

- **Find CODEX_HOME with `codex doctor`**; it is not always `~/.codex`.
- **Hooks are declared in `hooks.json` there**, not in TOML: `config.toml`'s `[hooks.state."<path to hooks.json>:<event>:0:0"]` tables are bookkeeping. Shape: event → groups → commands:

```json
{
  "hooks": {
    "PreToolUse": [
      { "hooks": [ { "type": "command", "command": "bash ./scripts/guard.sh", "timeout": 10 } ] }
    ]
  }
}
```

- Events (CamelCase; snake_case only in `[hooks.state]`): `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PermissionRequest`, `PostToolUse`, `SubagentStart`, `SubagentStop`, `Stop`. Fields seen: `type`, `command`, `timeout`; `matcher` unseen, so check your version before narrowing by tool. Stdin: `session_id`, `turn_id`, `transcript_path`, `cwd`, `hook_event_name`, `model`. `SessionStart`'s source (`startup`, `resume`, `clear`, `compact`) is what `matcher` matches; start needs `startup` and `resume` only.
- Mapping: start → `SessionStart`; guard → `PreToolUse` on writes; push, merge → `PostToolUse` on the shell.

## OpenCode

**Reads `AGENTS.md` natively, no pointer.** Extra rule files go in `instructions` in the project's `opencode.json` (globs allowed: reuse, don't copy); never the global config (Step 1).

The rituals and the guard are carried by the delivered verstak plugin in the global `~/.config/opencode/plugins/`; a rituals plugin of the repository's own in `.opencode/plugins/` silences its rituals — not the unsupported-contract warning — until the transition takes it off (**align**, Step 4, `The transition`, its OpenCode sign). The sample below is only for an installed delivery older than contract 11 — skills that arrived around the delivery while an older bridge stays at home. **Shape: OpenCode 2 (`@opencode/plugin` 2.0.4), a default export `{ id, setup(ctx) }`, no imports.** The 2.x loader rejects the 1.x shape (service log `SchemaError(Missing key at ["default"])`) and the rituals silently don't run.

```js
// .opencode/plugins/verstak-rituals.js — OpenCode 2
export default {
  id: "verstak-rituals",
  async setup(ctx) {
    // Own directory: a tool hook's input carries only sessionID, so the session's directory
    // (SessionInfo.location.directory, 2.0.4) is compared with the instance's (ctx.location).
    // Only a known foreign session is skipped; an unknown directory never silences the guard.
    // Directories compare canonicalized: the same folder arrives as /private/tmp/… or /tmp/…,
    // so realpath (falling back to the raw string), without a trailing separator.
    const { realpath } = await import("node:fs/promises");
    const canon = async (p) => {
      if (typeof p !== "string" || !p) return p;
      const r = await realpath(p).catch(() => p);
      return r.replace(/(?<=.)[\\/]+$/, "");
    };
    const own = await canon(ctx.location?.directory);
    const dirOf = async (sessionID) => {
      const info = await ctx.session.get({ sessionID }).catch(() => null);
      return canon(info?.location?.directory ?? info?.data?.location?.directory);
    };
    const mine = async (sessionID) => {
      const dir = await dirOf(sessionID);
      return !own || typeof dir !== "string" || !dir || dir === own;
    };
    // The server creates one plugin instance per spelling of the directory (/tmp/… and /private/tmp/…);
    // after canon both claim the session, so each message is said once per process: a set shared across
    // instances, keyed by the greeting's sessionID or the reminder's callID. No key, no dedupe —
    // otherwise the first id-less call would take the key undefined and silence all later ones.
    const said = (globalThis.__verstakRitualsSaid ??= new Set());
    const once = (key) => key == null || (!said.has(key) && !!said.add(key));
    // The shell tool is `shell` on 2.0.24; `bash` for earlier versions.
    const isShell = (tool) => ["shell", "bash"].includes(tool);
    // Memory guard: a throw from execute.before blocks the call. Same path rule as the Claude Code guard:
    // relative from the session directory; resolve component by component like realpath -m (a link is
    // replaced by its target and resolution continues, ".." applies to the resolved prefix, a missing tail
    // stays text). Over 40 hops, a loop, or a link lying in memory → refuse (fail closed). Memory is
    // recognised through ~/.claude/projects behind a link and case-insensitively (APFS, Windows).
    const { lstatSync, readlinkSync } = await import("node:fs");
    const { dirname, isAbsolute, join, parse } = await import("node:path");
    const { homedir } = await import("node:os");
    const slash = (p) => p.replaceAll("\\", "/");
    const parts = (p) => p.slice(parse(p).root.length).split(/[\\/]+/);
    // Resolved path; null = not resolved (limit, loop, unreadable link) or a link lying in memory.
    const real = (p, inMemory = () => false) => {
      let r = parse(p).root, rest = parts(p), hops = 0;
      while (rest.length) {
        const c = rest.shift();
        if (!c || c === ".") continue;
        if (c === "..") { r = dirname(r); continue; }
        const q = join(r, c);
        let link = false;
        try { link = lstatSync(q).isSymbolicLink(); } catch { /* missing: the tail stays text */ }
        if (!link) { r = q; continue; }
        let l = "";
        try { l = readlinkSync(q); } catch { /* unreadable: not resolved */ }
        if (++hops > 40 || !l || inMemory(q)) return null;
        if (isAbsolute(l)) r = parse(l).root;
        rest = [...parts(l), ...rest];
      }
      return r;
    };
    const home = join(homedir(), ".claude", "projects");
    const projects = slash(real(home) ?? home).toLowerCase();
    const inMemory = (p) => {
      const x = `${slash(p)}/`.toLowerCase();
      return /\/\.claude\/projects\/.*\/memory\//.test(x) || (x.startsWith(`${projects}/`) && /\/memory\//.test(x.slice(projects.length)));
    };
    const isLocalMemoryPath = (p, base) => {
      const abs = isAbsolute(String(p)) ? String(p) : `${base || process.cwd()}/${p}`;
      const r = real(abs, inMemory);
      return r === null || inMemory(abs) || inMemory(r);
    };
    // Call paths: write and edit carry `path` (`filePath` in earlier versions); patch (apply_patch) carries
    // patchText headers "*** Add File: ", "*** Update File: ", "*** Delete File: " and the target "*** Move to: ".
    const pathsOf = (input) =>
      ["patch", "apply_patch"].includes(input.tool)
        ? [...String(input.input?.patchText ?? "").matchAll(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm)].map((m) => m[1].trim())
        : ["write", "edit"].includes(input.tool) ? [input.input?.path ?? input.input?.filePath ?? ""] : [];
    await ctx.tool.hook("execute.before", async (input) => {
      const paths = pathsOf(input);
      if (!paths.length) return;
      const base = (await dirOf(input.sessionID)) || own;
      if (!paths.some((p) => isLocalMemoryPath(p, base))) return;
      if (!(await mine(input.sessionID))) return;
      throw new Error("BLOCKED: local agent memory is forbidden entirely (AGENTS.md, Persistence). Route the fact: repo conventions and code facts -> AGENTS.md; project state, servers, dated duties -> the project graph <Graph>; a user-scoped fact no project owns -> personal mind through the minding method of the verstak skill.");
    });
    // Push and merge: after a shell call, append one line to the result. Fire on the outcome, not the form:
    // help and --auto never fire; the exit code speaks for a command only when it is last in the chain or
    // stands before &&, otherwise the confirmation line in the output decides.
    // result's fields are read-only, so result itself is replaced; content is a string or an array of parts.
    await ctx.tool.hook("execute.after", async (input) => {
      if (!isShell(input.tool) || input.status !== "completed") return;
      const cmd = String(input.input?.command ?? "");
      const c = input.result.content;
      const out = typeof c === "string" ? c : (c ?? []).map((p) => p.text ?? "").join("\n");
      const exit = input.result.metadata?.exit; // key not checked live; without it the tail's form decides
      const arg = String.raw`(?:>&|\\.|'[^']*'|"(?:[^"\\]|\\.)*"|[^;&|)\n'"\\])*`; // quotes taken whole: a flag inside is text
      const at = (head, noop) => String.raw`(?:^|[;&|(\n] *)${head}(?=[ ;&|)\n]|$)(?!${arg} (?:${noop})(?:[ ;&|)\n]|$))`;
      const ran = (head, noop, said) =>
        new RegExp(at(head, noop)).test(cmd) &&
        (((exit ?? 0) === 0 && new RegExp(at(head, noop) + arg + String.raw`\s*(?:&&|$)`).test(cmd)) || said.test(out));
      const env = String.raw`(?:env +)?(?:[A-Za-z_]+=\S+ +)*`;
      const pull = new RegExp( // trunk pull as a command; chained to pull via &&, ; or a newline
        at(String.raw`${env}git(?: -C \S+)* (?:checkout|switch)`, "-h|--help") + String.raw` (?:main|master)(?=[ ;&|)\n]|$)` +
          String.raw`(?:${arg}(?:&&|;|\n))+ *${env}git(?: -C \S+)* pull(?=[ ;&|)\n]|$)`,
      );
      const push = String.raw`(?:env +)?(?:[A-Za-z_]+=\S+ +)*git(?: -C \S+)* push`;
      // A quiet push (-q/--quiet) prints no "To <remote>" and looks like a rejection, so git state decides:
      // command from line start through whole quotes, no <<, HEAD non-empty and equal to @{push}, branch not main/master.
      let quiet = false;
      if (new RegExp(String.raw`^(?:${arg}[;&|(\n] *)*` + push + String.raw`(?=[ ;&|)\n]|$)(?!${arg} (?:-h|--help)(?:[ ;&|)\n]|$))` + arg + String.raw` (?:-q|--quiet)(?=[ ;&|)\n]|$)`).test(cmd) && !cmd.includes("<<")) {
        // the session's directory, not the server process's; none → the hook stays silent
        const cwd = await dirOf(input.sessionID);
        if (typeof cwd === "string" && cwd) {
          const { execFileSync } = await import("node:child_process");
          const git = (...a) => { try { return execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
          const head = git("rev-parse", "HEAD");
          quiet = head !== "" && head === git("rev-parse", "@{push}") && !["main", "master"].includes(git("rev-parse", "--abbrev-ref", "HEAD"));
        }
      }
      const tagsOnly = /^(?=[\s\S]*\n [*] \[new tag\])(?![\s\S]*\n (?:[ +-] |\* (?!\[new tag\])))/; // a release tag is not a branch for review
      const note = (ran(push, "-h|--help", /To [^\n]+(?:\n [!=] .*)*\n [ *+-]/) && !tagsOnly.test(out)) || quiet
        ? "[verstak] Pushed, nothing shipped yet: self-review the diff, the vocabulary pass over the PR text; pick the review tier for the batch (verstak, methods/code-work.md, Cold review)."
        : ran("gh pr merge", "-h|--help|--auto|--disable-auto", /(Merged|Squashed and merged|Rebased and merged) pull request/) ||
            ran("fj pr merge", "-h|--help|--auto|--disable-auto", /Merged PR #/) || ((exit ?? 0) === 0 && pull.test(cmd))
          ? "[verstak] Merged: the after-merge acts (verstak, methods/code-work.md, After merge) — weave, the map, modes on evidence not on merge, end by axis, reconcile, feedback, vocabulary; work tasked by another agent: the seed and delivery modes only."
          : "";
      if (!note || !(await mine(input.sessionID)) || !once(input.id)) return;
      input.result = {
        ...input.result,
        content: typeof c === "string" ? `${c}\n\n${note}` : [...(c ?? []), { type: "text", text: note }],
      };
    });
    // Start: the first message of a new session. ctx.event.subscribe yields an async iterable of events;
    // the stream is shared by the machine's OpenCode service and carries sessions of every directory, so the
    // message goes only to a session whose directory matches this instance's (ctx.location), and only to a
    // root session (no parentID); child sessions (subagents, service sessions) are skipped. A failed prompt
    // for one session is caught in place; a loop failure goes to the service's stderr.
    // Same message as the SessionStart hook sample (references/align-hooks.md), from the AGENTS.md
    // cover: the align run fills <Graph> (its rN) and the two seqs (digits only); no angle brackets or quotes remain.
    const START =
      "Load the verstak skill (/verstak) and run its Start section before anything else. " +
      "Binding (.verstak.yaml): graph <Graph>, holon #<Focus holon>, role #<Agent role>.";
    const ac = new AbortController();
    (async () => {
      for await (const ev of await ctx.event.subscribe({ signal: ac.signal })) {
        if (ev.type !== "session.created" || !own || (await canon(ev.data?.location?.directory)) !== own) continue;
        if (typeof ev.data?.parentID === "string" || !once(ev.data?.sessionID)) continue;
        try {
          await ctx.session.prompt({ sessionID: ev.data.sessionID, text: START, delivery: "queue" });
        } catch (e) {
          console.error("[verstak-rituals] start message not delivered:", e);
        }
      }
    })().catch((e) => console.error("[verstak-rituals] start loop stopped:", e));
    return () => ac.abort(); // cleanup when the plugin unloads
  },
};
```

- **Hooks.** A throw from `execute.before` is the block. In `execute.after`, replace `result` whole (its fields are read-only). Checked against the 2.0.4 types (`@opencode/plugin`, `@opencode/schema`).
- **Scope.** The event stream carries every directory in the machine's OpenCode service: unfiltered, the start message would seat foreign sessions under this repo's role, hence the sample's checks. `mine` re-checks tool hooks, whose own-directory scope the types don't promise.
- Unobserved, so never reported as working: the merge reminder, `edit`, the guard on `patch`. On an OpenCode upgrade, check the sample against the types and the `REALITY.md` row.
- No TUI: messages go as a session prompt or to stderr. 2.x drops `slash: true`; register `/` commands via `ctx.command.transform`. Role files: `.opencode/agents/` (`Role files` below).

### Role files

`.opencode/agents/reader.md`, `worker.md`, `verifier.md`, `reviewer.md`, `recaller.md`, `designer.md`, `weaver.md`, `ingester.md`, `deputy.md`: the bodies of `align-delegation`, `Claude Code`. The same bodies verbatim; only the frontmatter differs. **The pin is needed, but it lives on the machine**: an unpinned OpenCode subagent inherits the caller's model, so each file carries a pin, and the file is a local projection out of git (**align**, Step 6); the launcher may pass a model at the call where the harness's call tool allows it. Each tier's `provider/model-id` and the norm of the choice: Step 6; the named model missing from the machine's providers → set no pin below: a question to the person through the launcher; meanwhile the unpinned role runs only where the call passes a top-tier model (Step 6).

```markdown
---
description: <same as for Claude Code>
mode: subagent
model: <provider/tier-id — the person's choice>
---
<same body>
```

- **Models.** Each tier's model and the norm of the choice: **align**, Step 6 (the middle tier for `reader`, `recaller`, `ingester` and `deputy`; a faster variant of the same family only where a run on the project graph returns correct node numbers). An inherited cheap model turns acceptance into guessing and review into proofreading that reads as approval.
- **No `tools`, no `mcpServers`**: each child's own bridge comes from the delivered plugin — `A child's bridge` below.
- **Lifetime**: until the assignment's outcome, not one turn — how a child ends and what the launcher gets then: `A child's lifetime` below; read it before acting on a child's end.
- The calling agent invokes them through the task tool; `@reader` … `@ingester` are the user's affordance. `reader` and `recaller` carry no launch line: they enter no case.

### A child's bridge

**No `tools`, no `mcpServers`** (unverified in OpenCode). The delivered plugin gives each child its own bridge when it stands: a satellite of the root's seat (`<root's seat>.sub-N`, `satellite_of` filled in); a root without a seat gets the child's `verstak_stand` refused, so the root stands first. Before standing, the child reads through the root's bridge and its writes are refused. The plugin runs the launch line itself; the seat-taking bodies read it as already run.

### A child's lifetime

A child that stood lives until the assignment's outcome: seat and bridge survive between turns, and a frame from its case wakes its own session. It ends when it has left its last case — `verstak_case(action="leave")` per case, or all with no `room`; the platform's `verstak_case(action="mine")` decides, not the plugin's count — or by `verstak_channel(action="leave")`; by the launching agent's `verstak_channel(action="revoke", standing=<child's seat>)` (final: the child can't stand again); by the platform removing its satellite seat; or by deleting the session. The plugin then removes the seat, and the server tells the launching agent of the end (`child_ended`); the child's last text comes as its task's result, and earlier finished turns are marked as turns; after the end the child's writes never go through the root's bridge. Esc or a cancelled turn — the child's own, or the launcher's cascading into it — only interrupts the turn: assignment, seat and cases stay alive. No idle limit: a child waiting on a person waits as long as it takes; remove a forgotten one from the board with `revoke`. The plugin's word about a turn cut by cascade does not wake the launching agent; a plugin reload restores seat and cases by key.
