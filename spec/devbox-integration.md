# Phase 3 Integration Spec — Declarative Wiring in `igouss/devbox-nix`

Target repo: `~/igouss/devbox-nix` · Slices: `S7`, `S10`

---

## 1. Objective

Assemble every component of the Personal Workspace declaratively in `devbox-nix` so a single `home-manager switch` + `nix flake check` pins, packages, configures, cross-version typechecks, and live-boot smoke-tests the entire plugin suite with zero imperative `pi-roam plugin install` steps.

*(Prerequisites for `core/` scanning, `mkPiPluginContractSrc`/`contractDeps`, and `devbox.pi.enablePlugins` already live in `~/igouss/devbox-nix/modules/{pi-plugins/framework.nix,services/pi-roam.nix}`.)*

---

## 2. Flake Inputs to Add (`devbox-nix/flake.nix`)

1. **`pi-roam-workspace-src`** → `git+https://github.com/igouss/pi-roam-workspace.git?ref=main` (`flake = false`)
2. **`pi-roam-wayland-gui-src`** *(Phase 4 / `S10`)* → `git+https://github.com/igouss/pi-roam-wayland-gui.git?ref=main` (`flake = false`)
3. **`rcarmo-pi-roam-plugins-src`** → `git+https://github.com/rcarmo/pi-roam-plugins.git?ref=main` (`flake = false`) — provides `plugins/editor` (`rcarmo.editor`) and `plugins/webterm` (`rcarmo.webterm`)

---

## 3. Nix Module Details (`devbox-nix/modules/pi-plugins/`)

### 3.1 `workspace.nix` (`igouss.workspace`)
- Registered via `devbox.simplePiPlugins.pi-roam-workspace` (zero runtime npm dependencies — enforced mechanically by `D6`!).
- Automatically gets `framework.nix` eval-time invariants, `pi-roam plugin check`, cross-version `tsc` against `pi-suite`, and `pi-plugins-live-smoke`.

### 3.2 `gondolin.nix` (`igouss.gondolin` — updated in `S7`)
- Stage `flakeLib.mkPiPluginContractSrc inputs.pi-roam-workspace-src` into `pi-roam-gondolin/node_modules/@igouss/pi-roam-workspace` so `igouss.gondolin` can register `SandboxStartPicker` against `SandboxLauncherToken` cleanly (`D6`).

### 3.3 `editor.nix` (`rcarmo.editor`)
- **Verified from upstream `plugins/editor/{plugin.json,package.json}`:**
  1. `rcarmo.editor` has runtime npm dependencies (`@codemirror/*`, `@lezer/highlight`, `@replit/codemirror-vim`) — package with Nix npm dependency staging (mirroring `gondolin.nix`) and register in both `devbox.piPlugins` and `devbox.piPluginSources`.
  2. `rcarmo.editor` sets `"default": "off"` in `plugin.json` — enable declaratively via `devbox.pi.enablePlugins = [ "rcarmo.editor" ]` (writes `plugins.on` in `pi.json`) and `devbox.piPluginSmokeEnable = [ "rcarmo.editor" ]` so it boots active in both production (`devbox-audit-pi-roam`) and `pi-plugins-live-smoke`.
  3. Integrates natively into `pi.files` (`FileViewers` `Edit` tab) for the `code` surface and `SessionParts` inside `SessionFrame` for the `ai` surface.

### 3.4 `webterm.nix` (`rcarmo.webterm`, optional `SessionParts` enhancement)
- `[verify PH3]` Inspect `rcarmo/pi-roam-plugins/plugins/webterm/package.json` for `ghostty-web` WASM dependencies and package analogously to `editor.nix`, plus declarative enable switch (`"default": "off"`).
- Note: `rcarmo.webterm` enhances `SessionFrame` side-panes (`ai` surface); standalone session-less terminals in `terminals` use Pi Roam's built-in `pi.terminals` (`KeptTerminals`) and `igouss.rexweb`.

### 3.5 `wayland-gui.nix` (`igouss.wayland-gui`, Slice `S10`)
- Packages `igouss/pi-roam-wayland-gui` with staged `@igouss/pi-roam-workspace` contract exports and bundled `noVNC` static assets (zero runtime CDN fetches).
- Appends the Phase 4 verified Wayland compositor + `pkgs.wayvnc` + `pkgs.wl-clipboard` + `pkgs.grim` to `devbox.services.piRoam.extraPath`.
- Injects declarative pinned GUI app presets (`devbox.piPlugins.waylandGui.apps`, e.g., Antigravity) consumed by both owner UI and preset-only agent `launch` tool.

---

## 4. Verification Gate

After wiring each phase into `devbox-nix`:
1. `nix flake check` passes all `checks.<system>.pi-plugin-<name>` derivations (including `core/*.ts` checks and cross-version `tsc`).
2. `checks.<system>.pi-plugins-live-smoke` boots **all** plugins simultaneously in one real `startServer` instance (`igouss.workspace`, `igouss.gondolin`, `igouss.relay`, `igouss.rexweb`, `igouss.accounts`, `igouss.tailscale`, `igouss.wayland-gui`, `mitsuhiko.kanbanestrator`, `rcarmo.editor`, `pi-roam-automation`) with HTTP `< 500` and `errors === 0`.
3. `devbox-audit` reports zero imperative plugin sources and all configured plugins loaded cleanly.
