/** Split shell commands without interpreting quoted or escaped operators. */
export function segments(command: string): { text: string; next: string }[] {
  const out: { text: string; next: string }[] = [];
  let cur = "";
  let quote = "";
  const substitutions: { cur: string; quote: string; depth: number }[] = [];
  for (let i = 0; i < command.length; i++) {
    const c = command[i] ?? "";
    if (quote === "'") {
      if (c === "'") quote = "";
      cur += c;
      continue;
    }
    if (c === "\\") {
      cur += c + (command[++i] ?? "");
      continue;
    }
    if (c === "$" && command[i + 1] === "(") {
      substitutions.push({ cur, quote, depth: 0 });
      cur = "";
      quote = "";
      i++;
      continue;
    }
    if (quote === '"') {
      if (c === '"') quote = "";
      cur += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      cur += c;
      continue;
    }
    const substitution = substitutions.at(-1);
    if (substitution && c === "(") substitution.depth++;
    if (substitution && c === ")") {
      if (substitution.depth === 0) {
        out.push({ text: cur.trimStart(), next: ")" });
        cur = substitution.cur + "$()";
        quote = substitution.quote;
        substitutions.pop();
        continue;
      }
      substitution.depth--;
    }
    if (
      (c === "&" && command[i - 1] === ">" && command[i - 2] !== "\\") ||
      !";&|()\n".includes(c)
    ) {
      cur += c;
      continue;
    }
    const next = (c === "&" || c === "|") && command[i + 1] === c ? c + c : c;
    out.push({ text: cur.trimStart(), next });
    i += next.length - 1;
    cur = "";
  }
  out.push({ text: cur.trimStart(), next: "" });
  while (substitutions.length) {
    const frame = substitutions.pop();
    if (frame) out.push({ text: (frame.cur + "$()").trimStart(), next: "" });
  }
  return out;
}
