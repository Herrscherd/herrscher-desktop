#!/bin/sh
set -eu
root="$(cd "$(dirname "$0")/.." && pwd)"
source_file="$(mktemp)"
trap 'rm -f "$source_file"' EXIT
curl -fsSL https://raw.githubusercontent.com/Herrscherd/herrscher/master/core/host/testdata/command_golden.txt -o "$source_file"
grep "^node	" "$source_file" > "$root/schema/command_golden.txt"
