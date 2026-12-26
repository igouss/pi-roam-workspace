# Phase 3 Integration Spec — Declarative Wiring in `igouss/devbox-nix`

Target repo: `~/igouss/devbox-nix` · Slices: `S7`, `S10`

---

## 1. Objective

Assemble every component of the Personal Workspace declaratively in `devbox-nix` so a single `home-manager switch` + `nix flake check` pins, packages, configures, cross-version typechecks, and live-boot smoke-tests the entire plugin suite with zero imperative `pi-roam plugin install` steps.

---

## 2. Prophylactic `framework.nix` & `pi-roam.nix` Foundations *(Completed)*

The following prerequisites have been implemented in `igouss/devbox-nix`:
1. **`framework.nix` `core/` scanning & `tsconfig.json` invariant:** `collectSourceFiles` recursively scans `core/**/*.ts` for `@ts-ignore`/`@ts-nocheck`/`@ts-expect-error`, and first-party plugins with `core/` files must include `"core/*.ts"` or `"core/**/*.ts"` in `tsconfig.json`.
2. **`framework.nix` `extraRm` pruning:** Default `extraRm` prunes `"scripts"`, `"spec"`, `"justfile"`, `"AGENTS.md"`, and `"ARCHITECTURE.md"` so only runtime plugin files ship into `$out/share/pi-plugins/<name>`.
3. **`framework.nix` cross-repo contract staging (`D6`):** Added `flake.lib.mkPiPluginContractSrc` (filters strictly to `package.json`, `plugin.ts`, `contract*.ts(x)`, and `core/**/*.ts`, never leaking `own*`/`server*`/`web*`) and `simplePiPluginSubmodule.contractDeps` for staging `@igouss/pi-roam-workspace` into downstream plugin `node_modules/`.
4. **Declarative `"default": "off"` plugin activation (`pi-roam.nix` + `framework.nix`):** Verified against upstream `apps/roam/src/config/pi-config.ts` (`plugins.on` / `plugins.off`). Added mergeable `devbox.pi.enablePlugins` / `devbox.pi.disablePlugins` in `modules/services/pi-roam.nix` and `devbox.piPluginSmokeEnable` in `framework.nix` (`pi-plugins-live-smoke`) so plugins like `rcarmo.editor` and `rcarmo.webterm` boot active in both production and `nix flake check` and pass `devbox-audit-pi-roam`.

---

## 3. Flake Inputs to Add (`devbox-nix/flake.nix`)

1. **`pi-roam-workspace-src`** → `git+https://github.com/igouss/pi-roam-workspace.git?ref=main` (`flake = false`)
2. **`pi-roam-wayland-gui-src`** *(Phase 4 / `S10`)* → `git+https://github.com/igouss/pi-roam-wayland-gui.git?ref=main` (`flake = false`)
3. **`rcarmo-pi-roam-plugins-src`** → `git+https://github.com/rcarmo/pi-roam-plugins.git?ref=main` (`flake = false`) — provides `plugins/editor` (`rcarmo.editor`) and `plugins/webterm` (`rcarmo.webterm`)
4. **`t3-pi-roam-plugins-src`** → `git+https://github.com/T3-Venture-Labs-Limited/pi-roam-plugins.git?ref=main` (`flake = false`) — provides `journal` (`superdao.journal`)

*(Already present in `flake.nix`: `pi-kanban-orchestrator-src` (`mitsuhiko.kanbanestrator`), `pi-roam-gondolin-src`, `pi-roam-relay-src`, `pi-roam-rexweb-src`, `pi-roam-accounts-src`, `pi-roam-tailscale-auth-src`, `pi-roam-automation-src`.)*

---

## 4. Nix Module Details (`devbox-nix/modules/pi-plugins/`)

### 4.1 `workspace.nix` (`igouss.workspace`)
- Registered via `devbox.simplePiPlugins.pi-roam-workspace` (zero runtime npm dependencies — enforced mechanically by `D6`!).
- Automatically gets `framework.nix` eval-time invariants, `pi-roam plugin check`, cross-version `tsc` against `pi-suite`, and `pi-plugins-live-smoke`.

### 4.2 `gondolin.nix` (`igouss.gondolin` — updated in `S7`)
- Stage `flakeLib.mkPiPluginContractSrc inputs.pi-roam-workspace-src` into `pi-roam-gondolin/node_modules/@igouss/pi-roam-workspace` so `igouss.gondolin` can register `SandboxStartPicker` against `SandboxLauncherToken` cleanly (`D6`).

### 4.3 `editor.nix` (`rcarmo.editor`)
- **Verified from upstream `plugins/editor/{plugin.json,package.json}`:**
  1. `rcarmo.editor` has runtime npm dependencies (`@codemirror/*`, `@lezer/highlight`, `@replit/codemirror-vim`) — package with Nix npm dependency staging (mirroring `gondolin.nix`) and register in both `devbox.piPlugins` and `devbox.piPluginSources`.
  2. `rcarmo.editor` sets `"default": "off"` in `plugin.json` — enable declaratively via `devbox.pi.enablePlugins = [ "rcarmo.editor" ]` (writes `plugins.on` in `pi.json`) and `devbox.piPluginSmokeEnable = [ "rcarmo.editor" ]` so it boots active in both production (`devbox-audit-pi-roam`) and `pi-plugins-live-smoke`.
  3. Integrates natively into `pi.files` (`FileViewers` `Edit` tab) for the `code` surface and `SessionParts` inside `SessionFrame` for the `ai` surface.

### 4.4 `webterm.nix` (`rcarmo.webterm`, optional `SessionParts` enhancement)
- `[verify PH3]` Inspect `rcarmo/pi-roam-plugins/plugins/webterm/package.json` for `ghostty-web` WASM dependencies and package analogously to `editor.nix`, plus declarative enable switch (`"default": "off"`).
- Note: `rcarmo.webterm` enhances `SessionFrame` side-panes (`ai` surface); standalone session-less terminals in `terminals` use Pi Roam's built-in `pi.terminals` (`KeptTerminals`) and `igouss.rexweb`.

### 4.5 `journal.nix` (`superdao.journal`)
- **Verified from upstream `journal/{plugin.json,profile.ts,web.tsx}`:**
  - `superdao.journal` has zero runtime npm dependencies and currently hardcodes `OWNER`, `VAULT` (path segments relative to `$HOME`), and `CRISIS_LINES` inside `profile.ts`.
  - **Temporary packaging workaround (tracked as non-canonical under `D5`):** Until upstream supports Pi Roam settings/preferences (or is replaced by a first-party journal plugin), expose declarative Home Manager options (`devbox.piPlugins.superdao-journal.{enable,owner,vaultSubpath}`), substitute `profile.ts` inside the Nix derivation, and ensure the vault directory exists during Home Manager activation.

### 4.6 `wayland-gui.nix` (`igouss.wayland-gui`, Slice `S10`)
- Packages `igouss/pi-roam-wayland-gui` with staged `@igouss/pi-roam-workspace` contract exports and bundled `noVNC` static assets (zero runtime CDN fetches).
- Appends the Phase 4 verified Wayland compositor + `pkgs.wayvnc` + `pkgs.wl-clipboard` + `pkgs.grim` to `devbox.services.piRoam.extraPath`.
- Injects declarative pinned GUI app presets (`devbox.piPlugins.waylandGui.apps`, e.g., Antigravity) consumed by both owner UI and preset-only agent `launch` tool.

---

## 5. Verification Gate

After wiring each phase into `devbox-nix`:
1. `nix flake check` passes all `checks.<system>.pi-plugin-<name>` derivations (including `core/*.ts` checks and cross-version `tsc`).
2. `checks.<system>.pi-plugins-live-smoke` boots **all** plugins simultaneously in one real `startServer` instance (`igouss.workspace`, `igouss.gondolin`, `igouss.relay`, `igouss.rexweb`, `igouss.accounts`, `igouss.tailscale`, `igouss.wayland-gui`, `mitsuhiko.kanbanestrator`, `rcarmo.editor`, `superdao.journal`, `pi-roam-automation`) with HTTP `< 500` and `errors === 0`.
3. `devbox-audit` reports zero imperative plugin sources and all configured plugins loaded cleanly.
