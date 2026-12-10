// The alignment support boundary (graph @nks/nks-dev, node #9786): the lowest cover contract the
// bridge still serves, and the last one align wrote before the binding (.verstak.yaml) replaced the
// counter (graph @nks/nks-dev, node #12877). Below the minimum an explicit entry (start,
// doctor, prepare) warns once (words/contract.ts) and touches nothing. The core reads both through
// index and knows no sibling's numbers.
export const CONTRACT_SUPPORT = { minimum: 11, target: 16 } as const;
