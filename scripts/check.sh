#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

capped() {
  if command -v systemd-run >/dev/null && [ -z "${CI:-}" ]; then
    systemd-run --user --scope -q -p MemoryMax=6G "$@"
  else
    "$@"
  fi
}

pnpm install --frozen-lockfile
pnpm protocol:generate
git add -N ui/src/protocol
git diff --exit-code -- ui/src/protocol
capped pnpm bindings:generate
git add -N ui/src/bridge
git diff --exit-code -- ui/src/bridge
pnpm biome ci .
capped pnpm exec svelte-check
capped pnpm vitest run
capped pnpm vite build

cargo fmt --all --check
capped cargo clippy --locked --workspace --all-targets -- -D warnings
capped cargo test --locked --workspace
RUSTDOCFLAGS="-D warnings" capped cargo doc --locked --workspace --no-deps
cargo deny check
cargo machete
