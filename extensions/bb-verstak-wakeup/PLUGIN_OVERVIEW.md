# Verstak Wakeup

The plugin queues addressed Verstak frames in a BB thread. Its watcher runs in the BB server, so the agent can finish a turn and accept new input. A retry can repeat a frame.

After `verstak_stand`, use `bb verstak attach` for a seat that needs the plugin. OpenCode, pi and orchestrator launches already have a listener. Never run a watchdog command inside a BB turn.

Inspect bindings with `bb verstak list` and available seats with `bb verstak places`. Use `bb verstak detach <key>` to remove a binding and discard its queued frames.
