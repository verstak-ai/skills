import { SERVER_LOCALE } from "../delivery/index.ts";
import { addressHeader, addressVersion } from "../shared/api/public-version.ts";
import { lang } from "../shared/lang.ts";

export function transportHeaders(extra?: Record<string, string>): Record<string, string> {
  const locale = SERVER_LOCALE[lang()];
  return {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    ...extra,
    [addressHeader]: addressVersion,
    ...(locale ? { "accept-language": locale } : {}),
  };
}
export function serviceSession(res: Response): string | null {
  const id = res.headers.get("mcp-session-id");
  if (id !== null && !/^sess_[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(id))
    throw new Error("invalid_service_session");
  return id;
}
