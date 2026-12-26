#!/usr/bin/env bash
set -euo pipefail

# Auto-format staged files with Biome and fail on any remaining lint/format warning or error.
# Designed for lefthook (`stage_fixed: true`) and the portable git pre-commit hook fallback.

if [ "$#" -eq 0 ]; then
  exit 0
fi

if [ -x "./node_modules/.bin/biome" ]; then
  exec ./node_modules/.bin/biome check --write \
    --no-errors-on-unmatched \
    --error-on-warnings \
    --diagnostic-level=info \
    "$@"
fi

if [ -f "package.json" ]; then
  echo "[FAIL] package.json exists, but ./node_modules/.bin/biome is missing." >&2
  echo "  Fix: run 'npm ci' (or 'npm install') before committing." >&2
  exit 1
fi

if command -v biome >/dev/null 2>&1; then
  exec biome check --write \
    --no-errors-on-unmatched \
    --error-on-warnings \
    --diagnostic-level=info \
    "$@"
fi

echo "[INFO] Biome not installed yet (no package.json and no global biome on PATH); skipping Biome format." >&2
