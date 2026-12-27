# Declarative Integration Spec — Nix Assembly

Slices: `slice:community-plugins`

## 1. Objective

Assemble unmodified community plugins, first-party plugins, compiled polyglot artifacts, and standalone services declaratively in `devbox-nix` so Nix checks and live smoke tests verify the workspace with zero imperative installs (`adr:separate-repos-per-component`, `adr:builtin-pi-roam-shell`).

The Nix flake configuration is the single source of truth for the concrete set of enabled plugins, binaries, and ingress routes—do not mirror that inventory here.

## 2. Verification Gate

`nix flake check` passes all configured checks, and live smoke boots all enabled plugins cleanly without server errors. `[verify PH1]`
