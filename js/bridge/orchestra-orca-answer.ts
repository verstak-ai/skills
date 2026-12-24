// The error code of an Orca CLI answer (graph @nks/nks-dev, node #9966): a refusal prints indented
// JSON {ok: false, error: {code}} on stdout and exits non-zero; only the code is kept.

/** The client's answer object, or null. The answer is the whole stdout, indented over many lines
 * (#9966); a line before it that is no JSON is
 * passed over — the answer is the last object opened at a line's start that parses to the end. */
export function answerObject(out: string): Record<string, unknown> | null {
  for (let at = out.length; at > 0;) {
    at = out.lastIndexOf("\n{", at - 1);
    const from = at < 0 ? 0 : at + 1;
    try {
      const value: unknown = JSON.parse(out.slice(from));
      return value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
    } catch {
      if (from === 0) return null;
    }
  }
  return null;
}

export function answerCode(out: string): string | null {
  const error = answerObject(out)?.error as { code?: unknown } | undefined;
  return typeof error?.code === "string" ? error.code : null;
}

/** A refusal code fit for a reason word: snake case, short — anything else is not kept. */
export const safeCode = (code: string | null): string | null =>
  code !== null && /^[a-z0-9_]{1,48}$/.test(code) ? code : null;
