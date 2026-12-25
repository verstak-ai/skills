---
name: help
description: "The person asks how to do something with Verstak, or says it doesn't work: help on the spot — one step in plain words, done with them where the tools allow, and one sentence on how to do it alone next time; a failure acknowledged, named from what the surface shows, worked around. Answers come from readiness, the tools' own descriptions and this delivery's texts, never from memory; no complaint is recorded. Triggers: 'how do I … in Verstak', 'where do I …', 'how to invite / connect / share', 'why doesn't it work', 'nothing works'. Needs the verstak_* tools."
---

# help — the person asks how, or says it doesn't work

**Use when:** the person asks how to do something with Verstak — "how do I invite someone to my graph?", "where do I connect a repository?", "how do I share this?", "can it do X?" — or says it doesn't work: "why doesn't it …", "nothing works", "this is broken", a curse at the product. Their signal is an invitation to help on the spot and to teach: do the step with them and show how it's done, so next time they can do it alone. Not for: "I don't know where to start" while a lasting readiness sign is missing (**onboarding**); your own trouble with a method or a tool (**feedback**); a question about their recorded work (**entry**).

**Help records no complaint** — help, don't file; never promise "I passed it to the team". Your own experience of a method or a tool while helping still goes to **feedback**.

## Read the signal

One question decides the move: **do they want to get something done, or did something they tried fail?**

- **How to** — they name a goal ("invite", "connect", "see what's recorded"): `How to`.
- **It doesn't work** — they name a failure, or only frustration: `It doesn't work`. Frustration without a named failure → ask in one short question what they tried and what they saw.

## Where the answer comes from

Never from memory of how products like this usually work. The sources, in this order:

1. **The surface itself.** `verstak_me(action="readiness")` prints each sign with its state, its next step and the nudges of what else can be done; a tool's own description and its `action="?"` say which moves it makes (inviting a person, sharing a graph, creating one) — that move is often the "where"; a refusal names its reason.
2. **This delivery's texts** — onboarding's word about capabilities and billing (**onboarding**, step 6), connecting the tools (**establish-mcp**; the commands for a person, byte for byte: `Connecting the agent` below), personal memory (**minding**), sharing work with another agent (**collaborate**).
3. **Their own data** — what exists in their graphs, read by **entry**.

Not found in any of them → say so plainly ("I don't know how Verstak does that"), never invent a button, a menu or a step. A guess sends the person to a place that doesn't exist, and that costs more than an honest "I don't know".

## Connecting the agent

Read whole before connecting a person's agent. The commands are byte for byte from this delivery's `SETUP.md` (`https://github.com/verstak-ai/skills/blob/main/SETUP.md`, step 1 and `Update and removal`). Give no other command, flag, address or path, and invent none; the step they need isn't here → say you have no exact step, and point to `SETUP.md`.

**First one question:** which agent they work in, and where — Claude Code in a terminal, **bb** (`getbb.app`), Claude Desktop, Codex, OpenCode, Antigravity, pi, Cursor. In **bb**, start with the **bb** step below; for threads of Claude Code, Codex and pi give that provider's step too. Don't ask where the code lives (GitHub, GitLab).

**One step** — the block of commands for their agent; after it, one phrase of what will follow: the first call of a Verstak tool opens the browser on the sign-in; the same account as in the window. No configs, paths or Node versions until they ask.

```sh
claude plugin marketplace add verstak-ai/skills
claude plugin install verstak@verstak-ai
```

```sh
codex plugin marketplace add https://github.com/verstak-ai/skills
codex plugin add verstak@verstak-ai
```

```sh
pi install git:github.com/verstak-ai/skills
```

**OpenCode, Antigravity, Cursor and others** — one line lays everything at once; no separate step for the skills; Node 22+ is needed, without it the line says what to install. macOS and Linux:

```sh
curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh
```

Windows, PowerShell:

```powershell
irm https://github.com/verstak-ai/skills/releases/latest/download/install.ps1 | iex
```

Then a new terminal window — the `verstak` command appears there — and a new session of the agent. OpenCode is connected already; the others: tell the agent "connect the Verstak graph".

**bb** — the plugin installs Verstak itself on the machine bb runs on, at once and without asking; Node 22+ is needed. So say it before the command: agents will be able to raise other agents here on a role's call, and the shell's `PATH` is edited; the person refuses either → first the one line above with `--no-orchestra` or `--no-modify-path`, then the plugin:

```sh
bb plugin install https://github.com/verstak-ai/skills.git --plugin verstak --yes
bb verstak login
```

The second line gives the sign-in link and, where the server gives one, the code for a phone; says Verstak isn't there yet → `bb verstak status` shows how the installation ended. Then a new thread.

**Asked by themselves — answer with this, not before:**

- what lands on the machine — the same installation shown instead of written:

  ```sh
  curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh -s -- --plan
  ```

  in bb — `bb verstak setup --plan`;
- to sign in beforehand — `verstak login` in a new terminal window; `verstak login --no-browser` only prints the link and the code;
- whether agents launch by themselves — yes: it is on by default where there is something to launch them with — on a role's call from a case, only in the graphs where the person's own agent is open now, only on their own calls and in the careful mode: an agent may stop and wait for a confirmation. To stop the waiting the person types `verstak orchestra auto on` at a terminal themselves, once for the whole machine (back — `auto off`); then a role's call from their account runs on it without questions. Off — `verstak orchestra off`, back on — `verstak orchestra on`; the refusal is remembered. To refuse at the installation itself — the flag `--no-orchestra`; in bb — first the one line with this flag, then the plugin: it installs at once and doesn't ask. Orca and pi are raised only after `auto on`, Orca with a launcher card of the person's own as well; Antigravity outside bb — after `auto on` too, or without it by a card of theirs in the mode `plan`, which only plans;
- how to remove it — first Verstak's plugin in the agent itself, or it brings the bridge back; then `verstak uninstall`, with the sign-in — `verstak uninstall --purge`, which takes the whole `~/.verstak-bridge`, a file of the person's own put there included: say so before they run it. The installed files the person changed stay and are named. The plugins' removal commands — `SETUP.md`, `Update and removal`.

Only a plugin of Claude Code, Codex or pi was installed — there is no `verstak` command in the terminal: in these lines write `node ~/.verstak-bridge/verstak-bridge.mjs` instead of `verstak`.

**Claude Desktop** — there is no one step yet: the one path to the graph is the delivery's bridge, and for Desktop it is longer. Say so plainly and offer Claude Code in the terminal; they want Desktop itself → lead by `SETUP.md`, the Claude Desktop branch, step by step. Don't offer the connector by the server's address: it goes around the bridge.

## How to

1. **One step, in plain words.** What to do, in a sentence, and where — readiness's next step, the tool move that does it, or the exact place a source names. One step, not the tour; the next one after they've done it.
2. **Do it with them where you can.** A step you can take with the tools on their word (creating a graph, binding their role, inviting by email) — take it, then say what now exists.
3. **Teach the way.** One sentence on how they'd do it themselves next time: where it lives and what to look for.

Say what happened, not what was hoped (`verstak`, `Report the receipt, not the hope`): an invitation by email is "I offered access" — the platform's answer doesn't mean the letter went; the letter only when its outcome comes.

## It doesn't work

1. **Acknowledge** in one sentence — no excuses, no defence of the product.
2. **Name what failed.** Find it before guessing: the step they took, what they expected, what they saw. Read what you can yourself — readiness's states, the refusal's words, in a harness, `node ~/.verstak-bridge/verstak-bridge.mjs doctor` when the tools are missing or silent (**establish-mcp**). Say what you found in their terms.
3. **Work around it** with what you have: another path to the same result, the step done for them on their word, or the setting that blocked it. Done → what now exists, and one sentence on how to avoid or fix it alone.
4. **Can't get past it** → say exactly what doesn't work and that you can't fix it from here; offer what can still be done now.

## Words

Plain English, short sentences, one question at most per message. Never the method's vocabulary (`svatantra`, `adhikarin` and their glyphs, holon, kriya, steward, seat, case lines), tool names or raw tool output — what they see is the product, not its kitchen. English only (`verstak`, `Communication`).
