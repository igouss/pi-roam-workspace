set shell := ["bash", "-euo", "pipefail", "-c"]

# Print the architectural rules mechanically enforced in this repository
check-list:
    @node scripts/check-core-purity.mjs --list

# Fast check: core purity + negative fixtures + ADRs (+ npm run check once S3 lands)
check:
    node scripts/check-core-purity.mjs
    node scripts/check-core-purity.mjs --verify-fixtures
    @if [ -f package.json ]; then npm run check; fi

# Full verification gate before pushing or merging
gate: check
    @if [ -f package.json ]; then npm test; fi
