// The command's directory in the user's PATH on Windows (#14570, @nks/nks-dev). What the new value is —
// pure functions; the registry itself — a thin layer over PowerShell's own .NET, which gives the
// value unexpanded and with its kind. reg.exe would answer in the console's code page and spoil a
// name that is not ASCII; `setx` cuts at 1024 characters and expands variables for good.
import { spawnSync } from "node:child_process";
import { join } from "node:path";

import { ENV_PREFIX } from "../delivery/index.ts";

/** The registry value as it lies: variables unexpanded, with the kind that says whether they expand. */
export interface UserPath {
  value: string;
  kind: string;
}

const expand = (s: string, env: NodeJS.ProcessEnv): string =>
  s.replace(/%([^%]+)%/g, (whole, name: string) => {
    const key = Object.keys(env).find((k) => k.toLowerCase() === name.toLowerCase());
    return (key && env[key]) || whole;
  });
const plain = (s: string, env: NodeJS.ProcessEnv): string =>
  expand(s.trim().replace(/^"(.*)"$/, "$1"), env)
    .replaceAll("/", "\\")
    .replace(/\\+$/, "")
    .toLowerCase();

/** The value with dir at its end; the same object — dir is there already, however it is spelled. */
export function addDir(
  now: UserPath | null,
  dir: string,
  env: NodeJS.ProcessEnv = process.env,
): UserPath {
  if (!now) return { value: dir, kind: "ExpandString" };
  if (now.value.split(";").some((p) => p.trim() && plain(p, env) === plain(dir, env))) return now;
  const glue = !now.value || now.value.endsWith(";") ? "" : ";";
  return { ...now, value: now.value + glue + dir };
}

/** The value without the entry that was added; the rest and its order are not touched. */
export function dropDir(now: UserPath, dir: string): UserPath {
  const parts = now.value.split(";");
  const at = parts.lastIndexOf(dir);
  if (at < 0) return now;
  parts.splice(at, 1);
  return { ...now, value: parts.join(";") };
}

const KEY = "[Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment'";
const RAW = "[Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames";
const READ = `
$has=@($k.GetValueNames()) -contains 'Path'
$kind='';$now=''
if($has){$kind=$k.GetValueKind('Path').ToString();$now=[string]$k.GetValue('Path','',${RAW})}
$seen=$kind+[char]10+$now
`;

/** Runs a script; null — PowerShell is not there or refused. The values go by the environment. */
export type RunScript = (script: string, values?: Record<string, string>) => string | null;

export const powershell: RunScript = (script, values = {}) => {
  const root = process.env.SystemRoot || "C:\\Windows";
  const exe = join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const full = `$ErrorActionPreference='Stop'\n${script}`;
  const r = spawnSync(exe, ["-NoProfile", "-NonInteractive", "-Command", full], {
    encoding: "utf8",
    env: { ...process.env, ...values },
    timeout: 60_000,
    windowsHide: true,
  });
  return r.status === 0 ? r.stdout.trim() : null;
};

export function readUserPath(run: RunScript = powershell): UserPath | null {
  const out = run(
    `$k=${KEY})${READ}[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($seen))`,
  );
  if (out === null) throw new Error("user_path_unreadable");
  const [kind = "", ...value] = Buffer.from(out, "base64").toString("utf8").split("\n");
  if (!kind) return null;
  if (kind !== "String" && kind !== "ExpandString") throw new Error(`user_path_kind: ${kind}`);
  return { kind, value: value.join("\n") };
}

/**
 * Write `next` (null — take the value away) if the registry still holds `was`, then tell the
 * running programs: .NET sends the settings notice after any change of a user variable, and
 * removing one that does not exist changes nothing.
 */
export function writeUserPath(
  was: UserPath | null,
  next: UserPath | null,
  run: RunScript = powershell,
): void {
  const v = (name: string): string => `${ENV_PREFIX}PATH_${name}`;
  const b64 = (s: string): string => Buffer.from(s, "utf8").toString("base64");
  const text = (name: string): string =>
    `[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:${v(name)}))`;
  const set = next
    ? `$k.SetValue('Path',${text("NEXT")},[Microsoft.Win32.RegistryValueKind]::${next.kind})`
    : "$k.DeleteValue('Path',$false)";
  const out = run(
    `$k=${KEY},$true)${READ}if($seen -cne ${text("WAS")}){'changed';exit 0}
${set};$k.Close()
[Environment]::SetEnvironmentVariable('${v("NOTICE")}',$null,'User')
'written'`,
    {
      [v("WAS")]: b64(`${was?.kind ?? ""}\n${was?.value ?? ""}`),
      [v("NEXT")]: b64(next?.value ?? ""),
    },
  );
  if (out !== "written")
    throw new Error(out === "changed" ? "user_path_changed" : "user_path_refused");
}
