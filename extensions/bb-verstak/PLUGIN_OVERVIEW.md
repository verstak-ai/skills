# Verstak

The plugin wakes a BB thread when an addressed Verstak frame arrives. Frames that come during a turn are held and sent as one message once the thread is free, so your next message never waits behind them. Its watcher runs in the BB server, so the agent can finish a turn and accept new input. A retry can repeat a frame.

It also installs Verstak on the machine BB runs on, when there is none yet, and hands over the sign-in from any device.

After `verstak_stand`, use `bb verstak attach` for a seat that needs the plugin. OpenCode with the Verstak plugin, pi and orchestrator launches already have a listener. Never run a watchdog command inside a BB turn.

Inspect bindings with `bb verstak list` and available seats with `bb verstak places`. Use `bb verstak detach <key>` to remove a binding and discard its queued frames.

## What it installs

Installing this plugin also installs Verstak on the machine where the BB server runs, unless it is already there. The plugin downloads one file from the latest published release at `github.com/verstak-ai/skills` and runs that file's own `install` command with your Node (22 or newer; without it nothing is downloaded, and the plugin says so). The command checks its bytes against the release before it writes anything. It writes to:

- `~/.verstak-bridge` — the bridge, the record of what was installed, the instructions for the agent, the sign-in and the state;
- `~/.local/bin/verstak` — the `verstak` command (on Windows `%LOCALAPPDATA%\Programs\Verstak\bin`);
- your shell's own file, a marked block that adds that directory to PATH: `~/.zshenv`; or `~/.bashrc` and the bash login file (`~/.bash_profile`, `~/.bash_login` or `~/.profile`); or a file in `~/.config/fish/conf.d` (on Windows the user's PATH, `HKCU\Environment`);
- `~/.config/opencode/plugins/verstak.js` and `~/.config/opencode/agents` — only if OpenCode is installed;
- `~/.claude/agents` — subagent roles;
- `~/.agents/skills` — skills, with links to them in `~/.gemini/config/skills`, `~/.cursor/skills` and `~/.codeium/windsurf/skills` where those programs are installed.

The plugin itself writes only to its own BB data directory. Files of yours in those places are left alone and named. Once you sign in, Verstak's orchestrator is on by default: it can start agents on this machine when your own roles are called. These agents work carefully and may stop for your confirmation; to let them work without it, type `verstak orchestra auto on` at your own terminal (`auto off` takes it back). Turn it off with `verstak orchestra off`; the plugin setting `orchestra` (off) makes an installation started by `bb verstak setup` refuse it from the start.

- `bb verstak setup --plan` shows what would be put where and writes nothing; `bb verstak setup` installs, repeats or finishes an installation; `bb verstak status` shows what stands.
- The installed Verstak updates itself; the plugin never updates it and does not bring it back after you remove it.
- **To remove everything it installed:** `node ~/.verstak-bridge/verstak-bridge.mjs uninstall` (or `verstak uninstall`), with `--purge` also the sign-in and the state. **To remove the plugin:** `bb plugin remove verstak` — this alone leaves Verstak in place, other programs may use it.
