// The money area of the api, /money/v1: per-service token and BYOK usage breakdown
// (nks-api 0.231.0, graph @nks/nks-dev, node #13163 v5, case №6540 [34]).
import { type Answer, areaRoot, type Init, read, rowOf } from "./door.ts";

/** One per-service usage row from GET /money/v1/me/usage?expand=service. */
export interface ServiceUsageItem {
  service: string;
  tokens_in: number;
  tokens_out: number;
  amount: number;
  byok_tokens_in: number;
  byok_tokens_out: number;
}

/** Parsed per-service usage summary returned by GET /money/v1/me/usage?expand=service. */
export interface ServiceUsage {
  items: ServiceUsageItem[];
}

const numOrZero = (v: unknown): number => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return 0;
};

export function serviceUsageOf(v: unknown): ServiceUsage | null {
  const x = rowOf(v);
  if (!x) return null;
  const inner = rowOf(x.data) ?? x;
  const byService = inner.by_service;
  const rawItems = Array.isArray(byService) ? byService : rowOf(byService)?.items;
  if (!Array.isArray(rawItems)) return null;
  const items: ServiceUsageItem[] = [];
  for (const raw of rawItems) {
    const row = rowOf(raw);
    const service = typeof row?.service === "string" ? row.service.trim() : "";
    if (!service) continue;
    items.push({
      service,
      tokens_in: numOrZero(row?.tokens_in),
      tokens_out: numOrZero(row?.tokens_out),
      amount: numOrZero(row?.amount),
      byok_tokens_in: numOrZero(row?.byok_tokens_in),
      byok_tokens_out: numOrZero(row?.byok_tokens_out),
    });
  }
  return { items };
}

/** GET /money/v1/me/usage?expand=service — read the caller's per-service token usage slice. */
export function myServiceUsage(base: string, init: Init): Promise<Answer<ServiceUsage | null>> {
  return read(`${areaRoot(base, "money")}/me/usage?expand=service`, "GET", init, serviceUsageOf);
}
