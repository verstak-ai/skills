// The alignment support boundary (graph @nks/nks-dev, node #9786): the lowest cover contract the
// bridge still serves, and the last one align wrote before the binding (.verstak.yaml) replaced the
// counter (graph @nks/nks-dev, node #12877). Below the minimum an explicit entry (start,
// doctor, prepare) warns once (words/contract.ts) and touches nothing. The core reads both through
// index and knows no sibling's numbers.
export const CONTRACT_SUPPORT = { minimum: 11, target: 16 } as const;

/**
 * The AGENTS.md byte budget (graph @nks/nks-dev, node #13258): the target to write to, the
 * warn ceiling under Antigravity agy's 24 KB truncation and the max of Codex's 32 KiB
 * project_doc_max_bytes — a harness past a budget silently truncates the tail.
 */
export const AGENTS_BUDGET = {
  targetBytes: 20_480,
  warnBytes: 24_000,
  maxBytes: 32_768,
} as const;
