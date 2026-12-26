# Declarative Integration Spec — `igouss/devbox-nix`

Repo: `~/igouss/devbox-nix` · Slices: `S1`, `S6`

## 1. Objective

Assemble unmodified community plugins, `igouss.apps`, compiled polyglot daemons, and Tailscale `svc:*` endpoints declaratively so `home-manager switch` + `nix flake check` pins, checks, and live-smoke-tests the workspace with zero imperative installs (`D6`, `D8`).

## 2. Flake Inputs & Modules

- **Inputs (`flake.nix`):** `rcarmo-pi-roam-plugins-src` (`S1`), `pi-roam-apps-src` (`S6`), and `pi-wayland-gui-src` (`S6`).
- **`editor.nix` & `webterm.nix` (`S1`):** Package `rcarmo.editor` (`@codemirror/*` npm staging) and `[verify PH1]` `rcarmo.webterm` (`ghostty-web` WASM); enable via `devbox.pi.enablePlugins` & `devbox.piPluginSmokeEnable` (both default `"off"`).
- **`apps.nix` & `wayland-gui.nix` (`S6`):**
  - Register the single generic `igouss.apps` TS bridge via `devbox.simplePiPlugins` with the declarative list of configured Tailscale `svc:*` service URLs + `LoadCredential` token paths.
  - Package pure-Rust `pi-wayland-guid` as a user systemd service (with compositor, `wayvnc`, `wl-clipboard`, `grim`, `devbox.piPlugins.waylandGui.apps` presets), expose via `devbox.ingress.services.gui`, and optionally include in `gondolin-oci-image` for sandbox visual testing.

## 3. Verification Gate

1. `nix flake check` passes all `checks.<system>.pi-plugin-*` and Rust crate checks.
2. `checks.<system>.pi-plugins-live-smoke` boots all plugins simultaneously with HTTP `< 500` and `errors === 0`.
3. `devbox-audit` reports zero imperative plugin sources, healthy plugins, and active `tailscale-serve-sync` services.
