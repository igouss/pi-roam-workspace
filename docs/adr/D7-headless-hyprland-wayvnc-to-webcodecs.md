# D7: Headless Hyprland + `wayvnc`/noVNC in V1 Behind `GuiStreamTransport`, Upgradable to VA-API WebCodecs in V2

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Running native Wayland/Hyprland apps (including Electron/Wayland apps such as Antigravity) inside a browser-based Pi Roam workspace requires a lightweight headless Wayland compositor and a secure browser-compatible display transport.

## Decision

Run a dedicated headless Hyprland compositor (`AQ_BACKEND=headless`, GPU `/dev/dri/renderD128` when available with software fallback) behind a `WaylandCompositorPort`, and abstract display streaming behind a `GuiStreamTransport` interface:
- **V1:** `wayvnc` bound to `127.0.0.1` + owner-authenticated Pi Roam WebSocket proxy + embedded `noVNC` canvas.
- **V2 (opt-in escalation):** Swap `GuiStreamTransport` to a Tier 1 Rust daemon using `ext_image_copy_capture_manager_v1` + VA-API H.264 + browser WebCodecs `VideoDecoder` (following `igouss/phonepad`) with zero UI/workspace changes.

## Trade-offs

| Dimension | Headless Hyprland + `wayvnc`/noVNC → WebCodecs (Chosen) | Xpra HTML5 (X11-centric) | Custom VA-API WebCodecs on Day 1 |
| :--- | :--- | :--- | :--- |
| Native Wayland / Hyprland & Electron Wayland apps (Antigravity) | First-class native Wayland + XWayland fallback | Primarily X11; Wayland client support is weaker | First-class native Wayland |
| Time to ship & runtime weight | Lightweight Nix binaries (`hyprland`, `wayvnc`, `grim`), fast V1 delivery | Heavy Python/Xorg dependency tree | High initial engineering cost (FFmpeg/VA-API/uinput/WebCodecs) |
| Latency & 60 fps animation fidelity | Good for dev/GUI apps in V1; 60 fps hardware-encoded path ready in V2 via same port | Good seamless windows, higher CPU overhead | Best-in-class 60 fps low latency |
| Headless VM without GPU | Clean Pixman/llvmpipe fallback | Software Xvfb works | Requires VA-API render node or software x264 fallback |
