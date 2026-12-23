# Verstak

The plugin wakes a BB thread when an addressed Verstak frame arrives. Frames that come during a turn are held and sent as one message once the thread is free, so your next message never waits behind them. Its watcher runs in the BB server, so the agent can finish a turn and accept new input. A retry can repeat a frame.

After `verstak_stand`, use `bb verstak attach` for a seat that needs the plugin. OpenCode with the Verstak plugin, pi and orchestrator launches already have a listener. Never run a watchdog command inside a BB turn.

Inspect bindings with `bb verstak list` and available seats with `bb verstak places`. Use `bb verstak detach <key>` to remove a binding and discard its queued frames.
