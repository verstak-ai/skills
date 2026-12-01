// Root sessions seen and when (plugin.ts): a subagent shares its parent's bridge (root by the
// parentID chain), and an ownerless bridge's frame goes to the freshest one seen — the v2 context
// lists no sessions. Child → parent as learnt: the owner's stop reaches a session's descendants
// (channel.ts, #7440).
/* eslint-disable @typescript-eslint/no-explicit-any -- the host's answer has no schema */
import type { Context } from "./plugin.ts";

export function createRoots(ctx: Context) {
  const roots = new Map<string, string>();
  const seen = new Map<string, number>();
  const parents = new Map<string, string>();
  async function rootOf(sessionID: string): Promise<string> {
    const known = roots.get(sessionID);
    if (known) {
      seen.set(known, Date.now());
      return known;
    }
    let root = sessionID;
    try {
      const visited = new Set<string>();
      for (;;) {
        visited.add(root);
        const res: any = await ctx.session.get({ sessionID: root } as any);
        const parent: string | undefined = res?.parentID ?? res?.data?.parentID;
        if (!parent || visited.has(parent)) break;
        parents.set(root, parent);
        root = parent;
      }
    } catch {
      // Unreadable now (not on disk yet at session.created): its own root for now, not cached (#4283).
      seen.set(root, Date.now());
      return root;
    }
    roots.set(sessionID, root);
    seen.set(root, Date.now());
    return root;
  }
  function freshestRoot(): string | null {
    let best: string | null = null;
    let at = -1;
    for (const [id, t] of seen) {
      if (t <= at) continue;
      best = id;
      at = t;
    }
    return best;
  }
  return { roots, seen, parents, rootOf, freshestRoot };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
