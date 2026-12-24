#!/bin/sh
# Verstak on macOS and Linux, the first installation:
#   curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh
#   curl -fsSL https://github.com/verstak-ai/skills/releases/latest/download/install.sh | sh -s -- --no-modify-path
# It checks Node, takes the bridge of the latest published release and runs the bridge's own
# `install` with your flags. Everything else - checking the bytes, laying the files, PATH,
# updates, removal - is that command's.
# The body is a function that the closed braces of the last line call: a script cut short by the
# network runs nothing.
set -u

verstak_install() {
  page=${VERSTAK_BRIDGE_RELEASES_PAGE_URL:-https://github.com/verstak-ai/skills/releases/latest}
  raw=${VERSTAK_BRIDGE_RAW_URL:-https://raw.githubusercontent.com/verstak-ai/skills}

  refuse() { # <what failed> <what to do>
    printf 'Verstak is not installed: %s.\nNothing on this computer was changed.\n%s\n' "$1" "$2" >&2
    exit 1
  }
  no_node() {
    refuse "Node 22 or newer is needed, and $1" \
      'Install Node 22 or newer (https://nodejs.org/), open a new terminal window and run the same command again.'
  }
  no_network() {
    refuse "$1" 'Check the network or the proxy and run the same command again.'
  }

  # A forgotten variable must not lead the line to another source in silence.
  if [ "${VERSTAK_BRIDGE_RELEASES_PAGE_URL:-}${VERSTAK_BRIDGE_RAW_URL:-}" ]; then
    printf 'The source is set by the environment: VERSTAK_BRIDGE_RELEASES_PAGE_URL - %s, VERSTAK_BRIDGE_RAW_URL - %s\n' "$page" "$raw" >&2
  fi

  command -v node >/dev/null || no_node 'it is not in PATH'
  node=$(node -p process.versions.node </dev/null 2>/dev/null)
  case ${node%%.*} in
    '' | *[!0-9]*) no_node 'the one in PATH does not run' ;;
  esac
  [ "${node%%.*}" -ge 22 ] || no_node "this one is $node"

  # The releases page redirects to the latest tag; GitHub's API would count requests per address.
  if command -v curl >/dev/null; then
    to=$(curl -fsS --connect-timeout 20 --max-time 60 -o /dev/null -w '%{redirect_url}' "$page")
    get() { curl -fsSL --connect-timeout 20 --speed-limit 1 --speed-time 30 -o "$2" "$1"; }
  elif command -v wget >/dev/null; then
    to=$(LC_ALL=C wget -S -t 2 -T 30 -O /dev/null "$page" 2>&1 |
      sed -n 's/^ *[Ll]ocation: *\([^ ]*\).*/\1/p' | head -n 1 | tr -d '\r')
    get() { wget -q -t 2 -T 30 -O "$2" "$1"; }
  else
    refuse 'there is neither curl nor wget here' 'Install curl and run the same command again.'
  fi
  tag=${to##*/releases/tag/}
  case $tag in
    *[!0-9A-Za-z.-]*) tag= ;;
    v[0-9]*.[0-9]*.[0-9]*) ;;
    *) tag= ;;
  esac
  [ "$tag" ] || no_network "the latest release is not known from $page"

  tmp=$(mktemp -d "${TMPDIR:-/tmp}/verstak-install.XXXXXX") ||
    refuse 'a temporary directory cannot be made' \
      'Free some space or set TMPDIR and run the same command again.'
  trap 'rm -rf "$tmp"' EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM
  url=$raw/$tag/skills/verstak/scripts/verstak-bridge.mjs
  get "$url" "$tmp/verstak-bridge.mjs" || no_network "not downloaded: $url"
  node "$tmp/verstak-bridge.mjs" install "$@"
  exit
}

{ verstak_install "$@"; }
