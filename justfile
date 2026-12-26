set shell := ["bash", "-euo", "pipefail", "-c"]

default: check

# Install pre-commit and pre-push git hooks (lefthook when available, portable fallback otherwise)
hooks:
    bash scripts/install-hooks.sh

# Auto-format repository files with Biome
fmt:
    @if [ -f package.json ]; then \
        npm run format; \
    elif command -v biome >/dev/null 2>&1; then \
        biome check --write .; \
    else \
        echo "[INFO] Biome not installed yet (no package.json and no global biome on PATH)." >&2; \
    fi

# Auto-format and run all fast static/mechanical checks
fix: fmt check

# Print all architectural fitness functions mechanically enforced in this repository
check-list:
    @node scripts/check-architecture.mjs --list

# Fast mechanical check: repo hygiene + architecture fitness suite + negative fixtures (+ npm run check once S0 lands)
check:
    node scripts/check-hygiene.mjs
    node scripts/check-architecture.mjs
    node scripts/check-architecture.mjs --verify-fixtures
    @if [ -f package.json ]; then npm run check; fi

# Full verification gate (1:1 parity with pre-commit & CI)
gate: check
    @if [ -f package.json ]; then npm test; fi

# Run the full pre-commit verification gate manually
pre-commit: gate
