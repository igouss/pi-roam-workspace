# Rust Wayland Host & Sandbox Daemon (`pi-wayland-guid`) Over HTTP/WS

- **Status:** Proposed *(pending Phase 3 spike verifying headless compositor + `wayvnc` resize & software fallback)*
- **Date:** 2026-12-26
- **Context:** Streaming native Wayland apps into a browser—and letting agents visually inspect isolated apps inside Gondolin sandboxes—needs reliable compositor supervision, multi-host reachability, zero Node proxy hops, and an upgrade path to native WebCodecs/WebRTC.

## Decision

Build **`pi-wayland-guid`** in **Rust** as a self-registering service plugged into `igouss.apps` (`adr:polyglot-services-and-thin-ts-adapters`, zero dedicated TS repo):
1. **Pure core + compositor supervision:** Transport-agnostic `#![no_std]` session core, headless Wayland compositor lifecycle (backend chosen by PH3 spike), clean child teardown, screenshots/clipboard, and `GET /.well-known/pi-service.json` exposing preset-only agent tools.
2. **Dual deployment:** Runs loopback-only behind authenticated Tailscale HTTPS/WSS on host/remote Linux boxes, and software-rendered behind Gondolin HTTP/WS ingress inside sandboxes.
3. **Swappable streaming port:** V1 supervises `wayvnc` over private internal IPC bridged to bundled `noVNC` over WSS; V2 upgrades in-place to native Wayland capture + hardware-accelerated WebCodecs/WebRTC without touching `igouss.apps` or the core.

## Revisit When

- The PH3 spike disqualifies the primary compositor candidate—pick the verified wlroots alternative before `slice:wayland-daemon`.
- V1 streaming latency is insufficient—upgrade the streaming port in-place to V2.
- V2 C/VA-API interop proves cleaner in another systems language—swap the daemon behind the same HTTP/WS + manifest contract.

## Trade-offs

| Dimension | Rust Daemon + `igouss.apps` (Proposed) | Unix-Socket Proxy via Pi Roam Node | Dedicated TS Plugin Per Host |
| :--- | :--- | :--- | :--- |
| Host, remote & sandbox reachability | One binary & HTTP/WS contract everywhere | Single-host; drops on reload | Extra TS adapter repo |
| Streaming path | Direct browser → daemon WSS/WebRTC | Extra Node proxy hop per frame | Same or extra hop |
| TS/React required | Zero (self-registers via manifest) | Node proxy + React UI | Custom TS plugin |
