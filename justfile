set shell := ["bash", "-euo", "pipefail", "-c"]

default: check

# Install pre-commit and pre-push git hooks
hooks:
    bash scripts/install-hooks.sh

# Fast zero-dependency repo hygiene, ADR/spec checks, and negative fixture tests
check:
    node scripts/check-hygiene.mjs
    node scripts/check-docs.mjs
    node --test scripts/check-docs.test.mjs
    arch-check check .

# Full verification gate (1:1 parity with pre-commit & CI)
gate: check

pre-commit: gate
