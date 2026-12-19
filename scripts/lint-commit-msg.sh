#!/bin/sh
# Check one commit message or pull request title against the rules in
# docs/agents/commits.md.
#
# Usage:
#   lint-commit-msg.sh <file>     the message is the contents of <file>
#   lint-commit-msg.sh -          the message is read from stdin
#
# Exits 0 when the message passes, 1 when it does not, 2 on bad usage.

set -u

TYPES='feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert'
MAX_HEADER=72

if [ "$#" -ne 1 ]; then
  echo "usage: $0 <file> | -" >&2
  exit 2
fi

if [ "$1" = "-" ]; then
  message=$(cat)
else
  message=$(cat "$1") || exit 2
fi

header=$(printf '%s\n' "$message" | sed -n '1p')
second=$(printf '%s\n' "$message" | sed -n '2p')

# Merge commits are written by git, not by the author.
case "$header" in
  "Merge "*) exit 0 ;;
esac

errors=0
fail() {
  if [ "$errors" -eq 0 ]; then
    echo "Bad commit message header: $header" >&2
  fi
  echo "  - $1" >&2
  errors=$((errors + 1))
}

if ! printf '%s\n' "$header" | grep -Eq "^($TYPES)(\([^()]+\))?!?: [^ ]"; then
  fail "must look like 'type(scope): subject', with the scope optional and the type one of: $(echo "$TYPES" | sed 's/|/, /g')"
else
  subject=${header#*: }
  case "$subject" in
    [[:upper:]]*) fail "the subject must start with a lowercase letter" ;;
  esac
  case "$subject" in
    *.) fail "the subject must not end with a period" ;;
  esac
fi

if [ "${#header}" -gt "$MAX_HEADER" ]; then
  fail "the header is ${#header} characters, the limit is $MAX_HEADER"
fi

if [ -n "$second" ]; then
  fail "the second line must be blank"
fi

if [ "$errors" -gt 0 ]; then
  echo "See docs/agents/commits.md for the rules." >&2
  exit 1
fi
