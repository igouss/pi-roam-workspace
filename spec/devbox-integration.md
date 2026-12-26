# Declarative Integration Spec — `igouss/devbox-nix`

Repo: `~/igouss/devbox-nix` · Slices: `slice:community-plugins`, `slice:wayland-packaging`

## 1. Objective

Assemble unmodified community plugins, `igouss.apps`, compiled polyglot daemons, and Tailscale `svc:*` endpoints declaratively so Nix checks and live smoke tests verify the workspace with zero imperative installs (`adr:separate-repos-per-component`, `adr:builtin-pi-roam-shell`).

## 2. Modules

- **Community plugins (`slice:community-plugins`):** Package and enable `rcarmo.editor` and `[verify PH1]` `rcarmo.webterm` alongside existing workspace plugins.
- **Polyglot bridge & Wayland daemon (`slice:wayland-packaging`):** Register `igouss.apps` with declarative service URLs and credential paths; package `pi-wayland-guid` as a user service behind Tailscale ingress (and optionally in the Gondolin guest image).

## 3. Verification Gate

`nix flake check` passes all plugin and Rust checks, live smoke boots all plugins cleanly without server errors, and `devbox-audit` reports zero imperative plugin sources.
