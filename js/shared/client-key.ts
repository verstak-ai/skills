// (graph @nks/nks-dev, node #15410)
import { randomBytes } from "node:crypto";
export const clientKey = (): string => `k_${randomBytes(16).toString("base64url")}`;
export const isClientKey = (v: unknown): v is string =>
  typeof v === "string" && /^k_[A-Za-z0-9_-]{21}[AQgw]$/.test(v);
