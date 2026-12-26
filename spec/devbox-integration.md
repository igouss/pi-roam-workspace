# Phase 3 Integration Spec — Declarative Wiring in `igouss/devbox-nix`

Target repo: `~/igouss/devbox-nix` · Slices: `S7`, `S10`

---

## 1. Objective

Assemble every component of the Personal Workspace declaratively in `devbox-nix` so a single `home-manager switch` + `nix flake check` pins, packages, configures, cross-version typechecks, and live-boot smoke-tests the entire plugin suite with zero imperative `pi-roam plugin install` steps.

---

## 2. Flake Inputs to Add (`devbox-nix/flake.nix`)

1. **`pi-roam-workspace-src`** → `git+https://github.com/igouss/pi-roam-workspace.git?ref=main` (`flake = false`)
2. **`pi-roam-wayland-gui-src`** *(Phase 4 / `S10`)* → `git+https://github.com/igouss/pi-roam-wayland-gui.git?ref=main` (`flake = false`)
3. **`rcarmo-pi-roam-plugins-src`** → `git+https://github.com/rcarmo/pi-roam-plugins.git?ref=main` (`flake = false`) — provides `plugins/editor` (`rcarmo.editor`) and `plugins/webterm` (`rcarmo.webterm`)
4. **`t3-pi-roam-plugins-src`** → `git+https://github.com/T3-Venture-Labs-Limited/pi-roam-plugins.git?ref=main` (`flake = false`) — provides `journal` (`superdao.journal`)

*(Already present in `flake.nix`: `pi-kanban-orchestrator-src`, `pi-roam-gondolin-src`, `pi-roam-relay-src`, `pi-roam-rexweb-src`, `pi-roam-accounts-src`, `pi-roam-tailscale-auth-src`, `pi-roam-automation-src`.)*

---

## 3. Nix Module Details (`devbox-nix/modules/pi-plugins/`)

### 3.1 `workspace.nix` (`igouss.workspace`)
- Registered via `devbox.simplePiPlugins.pi-roam-workspace` (zero runtime npm dependencies!).
- Automatically gets `framework.nix` eval-time invariants, `pi-roam plugin check`, cross-version `tsc` against `pi-suite`, and `pi-plugins-live-smoke`.

### 3.2 `editor.nix` (`rcarmo.editor`)
- **Important findings verified from upstream `plugins/editor/{plugin.json,package.json}`:**
  1. `rcarmo.editor` has runtime npm dependencies (`@codemirror/commands`, `@codemirror/lang-markdown`, `@codemirror/language`, `@codemirror/search`, `@codemirror/state`, `@codemirror/view`, `@lezer/highlight`, `@replit/codemirror-vim`) — cannot use `simplePiPlugins`; package with Nix npm dependency staging (mirroring `modules/pi-plugins/gondolin.nix`'s `node_modules` pattern) and register in both `devbox.piPlugins` and `devbox.piPluginSources`.
  2. `rcarmo.editor` sets `"default": "off"` in `plugin.json` — `[verify PH3]` confirm exact `pi.json` key in Pi Roam's `roamConfig` (`plugins.switches` or `plugins.enabled`) to enable `rcarmo.editor` declaratively so it loads active by default and passes `devbox-audit-pi-roam` (which asserts `.switch != null`).

### 3.3 `webterm.nix` (`rcarmo.webterm`, optional alongside `pi.terminals`)
- `[verify PH3]` Inspect `rcarmo/pi-roam-plugins/plugins/webterm/package.json` for `ghostty-web` WASM dependencies and package analogously to `editor.nix`.

### 3.4 `journal.nix` (`superdao.journal`)
- **Important finding verified from upstream `journal/profile.ts`:**
  - `superdao.journal` has zero runtime npm dependencies, and reads `OWNER`, `VAULT` (path segments relative to `$HOME`), and `CRISIS_LINES` from `profile.ts` (plus optional `JOURNAL_VAULT` env override `[verify PH3]`).
  - Expose declarative Home Manager options:
    ```nix
    devbox.piPlugins.superdao-journal = {
      enable = mkEnableOption "superdao.journal" // { default = true; };
      owner = mkOption { type = types.str; default = config.devbox.git.userName; };
      vaultSubpath = mkOption { type = types.listOf types.str; default = [ "journal" ]; };
    };
    ```
  - Generate/substitute `profile.ts` inside the Nix derivation (keeping `devbox.piPluginSources` clean) and ensure the target vault directory (`~/journal/Journal` or configured vault) exists via a Home Manager activation step.

### 3.5 `wayland-gui.nix` (`igouss.wayland-gui`, Slice `S10`)
- Packages `igouss/pi-roam-wayland-gui` (and bundles `noVNC` static browser assets cleanly inside the Nix derivation — zero runtime CDN fetches!).
- Appends `pkgs.hyprland`, `pkgs.wayvnc`, `pkgs.wl-clipboard`, and `pkgs.grim` to `devbox.services.piRoam.extraPath`.
- Injects declarative app presets (e.g., Antigravity) via env or `pi.json` device policy.

---

## 4. Verification Gate

After wiring each phase into `devbox-nix`:
1. `nix flake check` passes all `checks.<system>.pi-plugin-<name>` derivations.
2. `checks.<system>.pi-plugins-live-smoke` boots **all** plugins simultaneously in one real `startServer` instance (`igouss.workspace`, `igouss.gondolin`, `igouss.relay`, `igouss.rexweb`, `igouss.accounts`, `igouss.tailscale`, `igouss.wayland-gui`, `pi-kanban-orchestrator`, `rcarmo.editor`, `superdao.journal`, `pi-roam-automation`) with HTTP `< 500` and `errors === 0`.
3. `devbox-audit` reports zero imperative plugin sources and all configured plugins loaded cleanly.
