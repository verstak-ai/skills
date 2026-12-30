#!/usr/bin/env bash
# Candidate lines, never their values. Include generated text, exclude binary
# archives. An id field alone does not establish that its value is a UUID.
set -eu
cd "$(git rev-parse --show-toplevel)"
scan() {
  printf '\n%s\n' "$1"
  git grep -nIiE "$2" -- . ':!scripts/inventory-public-addresses.sh' |
    cut -d: -f1,2
}
scan 'UUID literals, including compact forms' '([[:xdigit:]]{8}-([[:xdigit:]]{4}-){3}[[:xdigit:]]{12}|(^|[^[:xdigit:]])[[:xdigit:]]{32}([^[:xdigit:]]|$))'
scan 'UUID names, schemas and parsers' 'uuid|\{8\}-\[|\{8\}-\('
scan 'Address consumers (review the source of each value)' '(room|channel|realm|standing|karta|author_user|secretary|frame|order)[_.]?id\b|spawned_for|previous_holder_gen|public-addresses-v1'
