# D7: Rust Wayland Host & Sandbox Daemon (`pi-wayland-guid`) Over HTTP/WS

- **Status:** Proposed *(pending Phase 3 spike verifying headless compositor + `wayvnc` resize & software fallback on nixpkgs)*
- **Date:** 2026-12-26
- **Context:** Streaming native Wayland/Electron apps (e.g., Antigravity) into a browser workspace—and letting AI agents visually inspect untrusted web/GUI apps inside Gondolin sandboxes—requires reliable Linux compositor supervision, multi-host/sandbox reachability, zero Node proxy overhead, and an upgrade path to VA-API WebCodecs/WebRTC.

## Decision

Build **`pi-wayland-guid`** in **Rust** (`profiles/RUST.md`) as a single self-registering service plugged into `igouss.apps` (`D2`, zero dedicated TS adapter repo):
1. **Rust daemon (`pi-wayland-guid`):** Owns the `#![no_std]` `GuiSession` core, headless Wayland compositor lifecycle (`WaylandCompositorPort`, compositor chosen by PH3 spike: Hyprland/Aquamarine vs. `labwc`/`sway`/`cage`), process-group/`PR_SET_PDEATHSIG` cleanup, `grim`, `wl-clipboard`, and serves its framework-free canvas/toolbar UI, JSON API, and `GET /.well-known/pi-service.json` manifest (declaring preset-only agent tools) over **HTTP/WS**.
2. **Dual deployment (Host/Remote + In-Sandbox):**
   - **Host / remote GPU box:** Loopback `127.0.0.1:<port>` exposed via `devbox.ingress.services.gui` (`https://gui.<tailnet>.ts.net`, `Tailscale-User-Login` + `LoadCredential` bearer token).
   - **Inside Gondolin sandboxes:** Same binary running software-rendered headless `labwc`/`cage` over Gondolin HTTP/WS ingress (`pi-env`), enabling isolated visual agent testing with zero host GUI exposure.
3. **Swappable streaming (`GuiStreamPort`):** V1 supervises `wayvnc` on a private internal `0o700` Unix socket bridged to bundled `noVNC` over WSS; V2 swaps `GuiStreamPort` in-place (`ext_image_copy_capture_manager_v1` + VA-API H.264 + WebCodecs/WebRTC) with zero changes to `igouss.apps` or the core.

## Revisit When

- The PH3 spike shows Aquamarine/Hyprland fails `wayvnc`, dynamic resize, or software fallback—select `labwc`/`sway`/`cage` before `S5`.
- `wayvnc`/noVNC latency is insufficient—upgrade `GuiStreamPort` in-place to VA-API H.264 + WebCodecs/WebRTC.
- V2 C/VA-API header interop proves much cleaner in Zig—swap the daemon behind the same HTTP/WS + `/.well-known/pi-service.json` contract.

## Trade-offs

| Dimension | Rust `pi-wayland-guid` + `igouss.apps` (Proposed) | Unix-Socket Proxy Through Pi Roam Node | Dedicated TS Plugin Per GUI Host |
| :--- | :--- | :--- | :--- |
| Host, remote GPU & Gondolin sandbox support | One binary & HTTP/WS protocol works everywhere | Single-host only; drops on Pi Roam reload | Extra TS adapter repo to maintain |
| Streaming performance | Direct browser → Rust WSS/WebRTC (zero Node hop) | Extra Node proxy hop per frame | Same or extra hop |
| TS/React code required | Zero (self-registers via `/.well-known/pi-service.json`) | Node proxy + React UI | Custom TS plugin |
