# Phase 3 Spec — Rust Wayland GUI Service (`igouss/pi-wayland-gui`)

Repo: `igouss/pi-wayland-gui` (pure Rust, 0 TS; created at `PH3`) · Slices: `S5`, `S6` · ADR: [`D7`](../docs/adr/D7-rust-wayland-daemon-over-tailscale.md) *(Proposed)*

## 1. Goal & Pre-Spike Gate (`[verify PH3]` Before `S5`)

Stream native Linux Wayland/Electron apps (e.g., Antigravity, Zed, CAD tools) on `This device` or remote tailnet Linux hosts—and run the same binary inside Gondolin sandboxes for isolated visual agent testing—with zero Node proxy hop and zero dedicated TS plugin code.

Before promoting `D7` to `Accepted` and starting `S5`, verify on pinned nixpkgs:
1. Headless compositor startup (GPU `/dev/dri/renderD128` + software fallback): Hyprland (`AQ_BACKEND=headless`) vs. minimal wlroots (`labwc`/`sway`/`cage`).
2. `wayvnc --unix-socket <short-0o700-path>` dynamic resize (`320×240` → `3840×2160`) + Electron Wayland (`NIXOS_OZONE_WL=1`, `--ozone-platform=wayland`).
3. `grim` PNG capture and `wl-copy`/`wl-paste` inside an isolated `XDG_RUNTIME_DIR`.

## 2. Architecture (`pi-wayland-guid`, Rust `profiles/RUST.md`)

- **Pure `#![no_std]` Core (`crates/gui-session`):** Transport-agnostic `GuiSession` Decider (`Stopped | Starting | Running | Stopping | Failed`), even-dimension viewport clamping (`[320, 3840] × [240, 2160]`), and owner-vs-agent launch policy (owner: preset or validated command; agent: **Nix-pinned preset IDs only**).
- **Compositor Supervision (`WaylandCompositorPort`):** Dedicated headless session in a short `0o700` `XDG_RUNTIME_DIR`, Linux process-group/`PR_SET_PDEATHSIG` teardown, GPU/software fallback, window list/focus/close, and `grim -o <output> -` screenshots.
- **Swappable Transport (`GuiStreamPort`):**
  - **V1:** Supervises `wayvnc` on a private internal `0o700` Unix socket, bridged to bundled `noVNC` over WSS.
  - **V2 (in-place):** Native `ext_image_copy_capture_manager_v1` + VA-API H.264 + virtual input/clipboard over WebCodecs/WebRTC.
- **Self-Registration & Context Bus (`igouss.apps`):**
  - Serves `GET /.well-known/pi-service.json` declaring tile/rail/side-pane metadata and preset-only agent tools (`status`, `launch`, `windows`, `screenshot`)—zero per-service TS plugin needed.
  - Serves its own framework-free canvas/toolbar UI (presets, window strip, Fit-to-Pane, clipboard sync, **Send Screenshot to Agent** via the 4-field `igouss.apps` `postMessage` envelope, Start/Restart/Stop).
- **Dual Deployment & Security (`INV-GUI-1`):**
  - **Host / remote GPU box:** Loopback `127.0.0.1:<port>` behind `devbox.ingress.services.gui` (`https://gui.<tailnet>.ts.net`, `Tailscale-User-Login` for browser traffic, `LoadCredential` bearer token for API calls).
  - **Gondolin sandbox (`WSP-064`):** Same binary inside the OCI guest image (software-rendered headless compositor) reachable via Gondolin HTTP/WS ingress (`pi-env`) for isolated visual inspection of untrusted web/GUI apps.

## 3. Nix Packaging (`S6` in `igouss/devbox-nix`)

- Package `pi-wayland-guid` as a user systemd service (with spike-verified compositor, `wayvnc`, `wl-clipboard`, `grim`, `devbox.ingress.services.gui`, and `devbox.piPlugins.waylandGui.apps` presets), register its `svc:gui` URL in `igouss.apps`, and optionally include `pi-wayland-guid` + software compositor in `gondolin-oci-image`.
