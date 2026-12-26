# D7: Headless Wayland Compositor + `wayvnc`/noVNC in V1 Behind `GuiStreamPort` & `GuiCanvasToken`, Upgradable to VA-API WebCodecs in V2

- **Status:** Proposed *(pending Phase 4 runtime spike verifying headless compositor + `wayvnc` dynamic resize & software fallback on pinned nixpkgs)*
- **Date:** 2026-12-26
- **Context:** Running native Linux Wayland desktop applications (including Electron/Wayland apps such as Antigravity) inside a browser-based Pi Roam workspace requires a lightweight headless Wayland compositor and an owner-authenticated browser display transport. Modern Hyprland migrated from wlroots to Aquamarine (`AQ_*`), dropping legacy `WLR_*` variables, whereas `wayvnc` targets wlroots screencopy/virtual-input protocols—so compositor choice (headless Hyprland vs. minimal wlroots compositor such as `labwc`/`sway`/`cage`) must be validated empirically in a Phase 4 spike before committing.

## Decision

Keep compositor and streaming implementation details strictly behind clean boundaries so neither `igouss.workspace` nor `core/gui-session.ts` depends on concrete runtime tools:
1. **Compositor behind `WaylandCompositorPort`:** Validate headless Hyprland (Aquamarine `AQ_BACKEND=headless`, DRM render node with software fallback) against a minimal wlroots alternative (`labwc`/`sway`) in a Phase 4 spike on pinned nixpkgs; accept the option with reliable `wayvnc` + dynamic resize + Electron Wayland support before starting `S8`.
2. **Backend transport (`GuiStreamPort`) + swappable viewer widget (`GuiCanvasToken`):**
   - **V1:** `wayvnc` bound strictly to a **`0o700` Unix domain socket** inside a private session runtime directory (never unauthenticated TCP), proxied via an owner-authenticated Pi Roam WebSocket route to an embedded `noVNC` canvas component.
   - **V2 (opt-in escalation):** Swap both the backend `GuiStreamPort` (Tier 1 Rust daemon using `ext_image_copy_capture_manager_v1` + VA-API H.264 + virtual input/clipboard control channel) and the client `GuiCanvasToken` (WebCodecs `VideoDecoder` + input capture) while keeping `GuiSurface` chrome, session lifecycle (`core/gui-session.ts`), and `igouss.workspace` integration untouched.
3. **Pure core stays transport-agnostic:** `core/gui-session.ts` models abstract session phases (`stopped | starting | running | stopping | failed`) and never embeds concrete adapter names (`"wayvnc"` / `"webcodecs"`).

## Revisit When

- The Phase 4 spike shows Aquamarine/Hyprland has unstable `wayvnc`, dynamic resize, or software-fallback behavior—switch immediately to a minimal wlroots compositor (`labwc`, `sway`, or `cage`) before starting `S8`.
- Interactive latency or frame rate over `wayvnc`/noVNC proves insufficient for daily use with Antigravity/CAD tools—escalate to V2 VA-API H.264 + WebCodecs behind `GuiStreamPort` and `GuiCanvasToken`.

## Trade-offs

| Dimension | Headless Wayland + `wayvnc`/noVNC → WebCodecs (Proposed) | Xpra HTML5 (X11-centric) | Custom VA-API WebCodecs on Day 1 |
| :--- | :--- | :--- | :--- |
| Native Wayland & Electron Wayland apps (Antigravity) | First-class native Wayland + XWayland fallback | Primarily X11; Wayland client support is weaker | First-class native Wayland |
| Time to ship & V1→V2 honesty | Fast V1 delivery; explicitly acknowledges V2 swaps both backend daemon and browser canvas (video + separate input channel) | Heavy Python/Xorg dependency tree | High initial engineering cost (VA-API/WebCodecs/input/IME/clipboard) |
| Compositor stability on nixpkgs | Spike-gated before `S8` so we don't inherit Aquamarine/`wayvnc` incompatibilities blindly | Stable X11 stack | Same compositor requirement |
| Security isolation | `0o700` Unix socket + owner-only WS proxy + preset-only agent launch tool | Requires custom auth proxy | Same auth proxy requirement |
