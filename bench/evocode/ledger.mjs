// Cost ledger: one row per model call, split by path. Unknown spend is null, never 0.
const PATHS = ['server', 'local_hint'];

export function createLedger() {
  const rows = [];
  return {
    record(row) {
      if (row.path !== undefined && !PATHS.includes(row.path)) throw new Error(`ledger: unknown path ${row.path}`);
      rows.push({
        path: 'server',
        paid: false,
        hinted: false,
        usage: null,
        usd: null,
        wallMs: 0,
        ...row,
      });
    },
    rows: () => rows.slice(),
    summary() {
      const out = { paidCalls: rows.filter((r) => r.paid).length };
      let totalUsd = 0;
      for (const p of PATHS) {
        const mine = rows.filter((r) => r.path === p);
        const unknown = mine.filter((r) => r.usd === null || r.usd === undefined);
        const sum = (k) => mine.reduce((a, r) => a + (r.usage?.[k] ?? 0), 0);
        const usd = unknown.length ? null : mine.reduce((a, r) => a + r.usd, 0);
        out[p] = {
          calls: mine.length,
          unknownCalls: unknown.length,
          input: sum('input'),
          cached: sum('cached'),
          output: sum('output'),
          wallMs: mine.reduce((a, r) => a + r.wallMs, 0),
          usd,
        };
        totalUsd = totalUsd === null || usd === null ? null : totalUsd + usd;
      }
      out.totalUsd = totalUsd;
      return out;
    },
  };
}
