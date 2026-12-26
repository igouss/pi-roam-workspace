set shell := ["bash", "-euo", "pipefail", "-c"]

# Print all architectural fitness functions mechanically enforced in this repository
check-list:
    @node scripts/check-architecture.mjs --list

# Fast check: architecture fitness suite + negative fixtures (+ npm run check once S3 lands)
check:
    node scripts/check-architecture.mjs
    node scripts/check-architecture.mjs --verify-fixtures
    @if [ -f package.json ]; then npm run check; fi

# Full verification gate before pushing or merging
gate: check
    @if [ -f package.json ]; then npm test; fi
