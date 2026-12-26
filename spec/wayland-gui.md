# Phase 3 Spec — Rust Wayland GUI Service (`igouss/pi-wayland-gui`)

Repo: `igouss/pi-wayland-gui` (pure Rust, created at `PH3`) · Slices: `slice:wayland-daemon`, `slice:wayland-packaging` · ADR: [`adr:rust-wayland-daemon-over-tailscale`](../docs/adr/rust-wayland-daemon-over-tailscale.md) *(Proposed)*

## 1. Goal

Stream native Linux Wayland apps from host/remote Linux boxes—and run the same binary software-rendered inside Gondolin sandboxes for isolated visual agent testing—loopback-only behind authenticated HTTPS/WSS with zero Node proxy hop and zero per-service TS code (`inv:gui.loopback_private_ipc_and_presets`, `req:gui.sandbox_software_mode`).

## 2. Pre-Spike Gate (`[verify PH3]` Before `slice:wayland-daemon`)

`adr:rust-wayland-daemon-over-tailscale` remains `Proposed` until a nixpkgs spike verifies:
1. Headless compositor startup (GPU + software fallback) with clean child teardown.
2. Private-IPC `wayvnc` dynamic resize and Wayland Electron rendering over authenticated WSS.
3. Screenshot capture and clipboard sync inside an isolated runtime directory.

Detailed daemon architecture and `devbox-nix` packaging (`slice:wayland-packaging`) will be finalized once the PH3 spike settles the ADR.
