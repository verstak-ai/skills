// The command in PATH (#14570, @nks/nks-dev): small scripts that find Node and run the home bridge
// with the person's mark. They hold no version and no logic — a new bridge needs no new command.
// macOS and Linux — one sh file; Windows — a .cmd for cmd and PowerShell and an sh file for Git
// Bash. No .ps1: the default execution policy refuses it before the .cmd is tried.
import { homedir } from "node:os";
import { join } from "node:path";

import { APP_DIR, COMMAND, HOME_BRIDGE_FILE, HOME_DIR, PERSON } from "../delivery/index.ts";
import { PERSON_MARK } from "../shared/caller.ts";
import { words } from "../shared/lang.ts";

export const NODE_MIN = 22;
/** By this line a file is known as ours, whatever release laid it. */
export const SHIM_MARK = `${COMMAND}-command`;

export function commandDir(platform: string): string {
  if (platform !== "win32") return join(homedir(), ".local", "bin");
  const local = process.env.LOCALAPPDATA?.trim() || join(homedir(), "AppData", "Local");
  return join(local, "Programs", APP_DIR, "bin");
}

// Where Node lies when the shell that calls has not set its version manager up.
const ELSEWHERE = [
  "/opt/homebrew/bin/node",
  "/usr/local/bin/node",
  '"$HOME/.volta/bin/node"',
  '"$HOME/.local/share/mise/shims/node"',
  '"$HOME/.local/share/fnm/aliases/default/bin/node"',
  '"$HOME"/.nvm/versions/node/*/bin/node',
];

/** `home` — the variable that names the home the bridge itself sees. */
function shText(home: "HOME" | "USERPROFILE"): string {
  const w = words(PERSON);
  const quoted = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`;
  return `#!/bin/sh
# ${SHIM_MARK}
bridge="$${home}/${HOME_DIR}/${HOME_BRIDGE_FILE}"
if [ ! -f "$bridge" ]; then
  echo ${quoted(w.shimNoBridge())} >&2
  exit 1
fi
for node in "$(command -v node)" ${ELSEWHERE.join(" ")}; do
  [ -x "$node" ] || continue
  case "$("$node" --version 2>/dev/null)" in
    v2[2-9].* | v[3-9][0-9].* | v[1-9][0-9][0-9]*)
      ${PERSON_MARK}=1
      export ${PERSON_MARK}
      exec "$node" "$bridge" "$@"
      ;;
  esac
done
echo ${quoted(w.shimNoNode(NODE_MIN))} >&2
exit 3
`;
}

// The line that runs the bridge leaves the batch file first ("(goto)"): uninstall deletes this very
// file, and cmd would look for it again; and a bare "exit /b" there loses the exit code for
// "cmd /c" and PowerShell. The inner cmd keeps the mark out of the person's window. The words are
// ASCII: the console's code page is not known here.
function cmdText(): string {
  const w = words(PERSON);
  const bridge = `%USERPROFILE%\\${HOME_DIR}\\${HOME_BRIDGE_FILE}`;
  return [
    "@echo off",
    `rem ${SHIM_MARK}`,
    "setlocal",
    'set "NODE_MAJOR="',
    `for /f "tokens=1 delims=v." %%a in ('node --version 2^>nul') do set "NODE_MAJOR=%%a"`,
    "if not defined NODE_MAJOR goto nonode",
    `if %NODE_MAJOR% LSS ${NODE_MIN} goto nonode`,
    `if not exist "${bridge}" goto nobridge`,
    `(goto) 2>nul & cmd /d /s /c "set "${PERSON_MARK}=1"& node "${bridge}" %*"`,
    ":nonode",
    `echo ${w.cmdNoNode(NODE_MIN)} 1>&2`,
    "exit /b 3",
    ":nobridge",
    `echo ${w.cmdNoBridge()} 1>&2`,
    "exit /b 1",
    "",
  ].join("\r\n");
}

/** The files of the command, by their paths. */
export function shimFiles(platform: string): { path: string; text: string }[] {
  const dir = commandDir(platform);
  const sh = join(dir, COMMAND);
  if (platform !== "win32") return [{ path: sh, text: shText("HOME") }];
  return [
    { path: `${sh}.cmd`, text: cmdText() },
    { path: sh, text: shText("USERPROFILE") },
  ];
}
