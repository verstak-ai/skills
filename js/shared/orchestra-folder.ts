// Delegation applies before a standing is registered, including inside the run's subfolders (#8576).
import { RUNTIME_PREFIX } from "../delivery/product.ts";

export const ORCHESTRA_WORKTREE_RE = new RegExp(
  String.raw`(?:^|[/\\])(?:\.worktrees[/\\]orchestra-[^/\\]+|${RUNTIME_PREFIX}-[a-f0-9-]{36})(?:[/\\]|$)`,
  "i",
);
