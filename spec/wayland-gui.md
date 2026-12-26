# Phase 3 Spec — Rust Wayland GUI Service (`igouss/pi-wayland-gui`)

Repo: `igouss/pi-wayland-gui` (pure Rust, created at `PH3`) · Slices: `S5`, `S6` · ADR: [`D7`](../docs/adr/D7-rust-wayland-daemon-over-tailscale.md) *(Proposed)*

## 1. Goal & Pre-Spike Gate (`[verify PH3]` Before `S5`)

Stream native Linux Wayland apps from host/remote Linux boxes—and run the same binary inside Gondolin sandboxes for isolated visual agent testing—with zero Node proxy hop and zero per-service TS code.

Before promoting `D7` to `Accepted` and starting `S5`, verify on nixpkgs:
1. Headless compositor startup (GPU + software fallback).
2. Private-IPC `wayvnc` dynamic resize and Wayland Electron rendering.
3. Screenshot capture and clipboard sync inside an isolated runtime directory.

## 2. Architecture (`pi-wayland-guid`)

- **Pure core:** Transport-agnostic `GuiSession` state machine, viewport clamping, and owner-vs-agent launch policy (agent restricted to configured preset IDs).
- **Compositor & swappable stream ports:** Dedicated headless compositor in a private runtime directory with clean child teardown; **V1** bridges private-IPC `wayvnc` to bundled `noVNC` over WSS; **V2** swaps in native Wayland capture + hardware-accelerated WebCodecs/WebRTC behind the same port.
- **Self-registration & UI:** Exposes `GET /.well-known/pi-service.json` for `igouss.apps` and serves its own framework-free canvas/toolbar UI with **Send Screenshot to Agent** via the shared `postMessage` bus.
- **Dual deployment (`INV-GUI-1`):** Binds loopback-only behind Tailscale HTTPS/WSS auth on hosts, or behind Gondolin ingress (software-rendered) inside sandboxes (`WSP-064`).

## 3. Nix Packaging (`S6`)

Package `pi-wayland-guid` as a user service with configured presets and Tailscale ingress in `igouss/devbox-nix`, register it in `igouss.apps`, and optionally include it in the Gondolin guest image.
