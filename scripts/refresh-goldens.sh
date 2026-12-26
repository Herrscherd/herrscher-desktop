#!/bin/sh
set -eu
root="$(cd "$(dirname "$0")/.." && pwd)"
base="https://raw.githubusercontent.com/Herrscherd/herrscher/master"
source_file="$(mktemp)"
trap 'rm -f "$source_file"' EXIT
curl -fsSL "$base/core/host/testdata/command_golden.txt" -o "$source_file"
grep "^node	" "$source_file" > "$root/schema/command_golden.txt"
curl -fsSL "$base/core/internal/state/sessionview/testdata/session_list.golden.json" -o "$root/schema/session_list.golden.json"
