#!/bin/sh
set -eu
root="$(cd "$(dirname "$0")/.." && pwd)"
curl -fsSL https://raw.githubusercontent.com/Herrscherd/herrscher/master/core/host/testdata/command_golden.txt -o "$root/schema/command_golden.txt"
