#!/usr/bin/env bash
set -euo pipefail

# Install git pre-commit and pre-push hooks for pi-roam-workspace.
repo_root="$(git rev-parse --show-toplevel)"
cd "$repo_root"

hooks_path="$(git config --get core.hooksPath 2>/dev/null || true)"
if [ -n "$hooks_path" ] && [ -x "$hooks_path/pre-commit" ]; then
  echo "[PASS] Global git hooks already active via core.hooksPath=$hooks_path."
  exit 0
fi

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
    exit 1
  fi

  printf '%s' "$content" > "$target"
  chmod +x "$target"
}

hook_body='#!/usr/bin/env bash
# pi-roam-workspace-managed-hook (fallback when lefthook is not installed)
set -euo pipefail
[ "${LEFTHOOK:-1}" = "0" ] && exit 0
cd "$(git rev-parse --show-toplevel)"
node scripts/check-hygiene.mjs
node scripts/check-docs.mjs
node --test scripts/check-docs.test.mjs
arch-check check .
'

install_hook "pre-commit" "$hook_body"
install_hook "pre-push" "$hook_body"
echo "[PASS] Installed portable pre-commit & pre-push git hooks into $hooks_dir."
