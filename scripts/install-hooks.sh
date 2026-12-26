#!/usr/bin/env bash
set -euo pipefail

# Install git pre-commit and pre-push hooks for pi-roam-workspace.
# Uses `lefthook install` when lefthook is available; otherwise installs portable
# managed git hooks that run the exact same verification gates (and auto-delegate
# to lefthook if it is installed later).

repo_root="$(git rev-parse --show-toplevel)"
cd "$repo_root"

if command -v lefthook >/dev/null 2>&1; then
  lefthook install
  echo "[PASS] Installed git hooks via lefthook (lefthook.yml)."
  exit 0
fi

hooks_dir="$(git rev-parse --git-path hooks)"
mkdir -p "$hooks_dir"

install_hook() {
  local name="$1"
  local content="$2"
  local target="$hooks_dir/$name"

  if [ -f "$target" ] && ! grep -q "pi-roam-workspace-managed-hook" "$target"; then
    echo "[FAIL] Refusing to overwrite existing unmanaged git hook: $target" >&2
    echo "  Fix: remove/merge $target or install lefthook and run 'lefthook install -f'." >&2
    exit 1
  fi

  printf '%s' "$content" > "$target"
  chmod +x "$target"
}

pre_commit_body='#!/usr/bin/env bash
# pi-roam-workspace-managed-hook (fallback when lefthook is not installed)
set -euo pipefail

if [ "${LEFTHOOK:-1}" = "0" ]; then
  exit 0
fi

repo_root="$(git rev-parse --show-toplevel)"
cd "$repo_root"

if command -v lefthook >/dev/null 2>&1; then
  exec lefthook run pre-commit
fi

# 1. Auto-format fully-staged files with Biome and re-stage them without clobbering unstaged hunks.
declare -A unstaged_map=()
while IFS= read -r -d "" file; do
  unstaged_map["$file"]=1
done < <(git diff --name-only -z)

staged_clean=()
while IFS= read -r -d "" file; do
  if [ -f "$file" ] && [ -z "${unstaged_map[$file]+x}" ]; then
    staged_clean+=("$file")
  fi
done < <(git diff --cached --name-only --diff-filter=ACMR -z)

if [ "${#staged_clean[@]}" -gt 0 ]; then
  bash scripts/format-staged.sh "${staged_clean[@]}"
  git add -- "${staged_clean[@]}"
fi

# 2. Run all mechanical verification gates (1:1 parity with CI).
node scripts/check-hygiene.mjs
node scripts/check-architecture.mjs
node scripts/check-architecture.mjs --verify-fixtures

if [ -f package.json ]; then
  npm run check
  npm test
fi
'

pre_push_body='#!/usr/bin/env bash
# pi-roam-workspace-managed-hook (fallback when lefthook is not installed)
set -euo pipefail

if [ "${LEFTHOOK:-1}" = "0" ]; then
  exit 0
fi

repo_root="$(git rev-parse --show-toplevel)"
cd "$repo_root"

if command -v lefthook >/dev/null 2>&1; then
  exec lefthook run pre-push
fi

node scripts/check-hygiene.mjs
node scripts/check-architecture.mjs
node scripts/check-architecture.mjs --verify-fixtures

if [ -f package.json ]; then
  npm run check
  npm test
fi
'

install_hook "pre-commit" "$pre_commit_body"
install_hook "pre-push" "$pre_push_body"

echo "[PASS] Installed portable pre-commit & pre-push git hooks into $hooks_dir (lefthook not found; will auto-delegate if lefthook is installed later)."
