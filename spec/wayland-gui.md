# Phase 4 Spec — Lightweight Wayland GUI Plugin (`igouss/pi-roam-wayland-gui`)

Target repo: `igouss/pi-roam-wayland-gui` (new private repo created when starting `PH4`) · Plugin ID: `igouss.wayland-gui` · Slices: `S8`, `S9`, `S10` · Related ADR: [`D7`](../docs/adr/D7-headless-hyprland-wayvnc-to-webcodecs.md) *(Proposed — spike-gated)*

---

## 1. Goal

Run native Linux Wayland desktop applications on **`This device`** (V1 scope — remote Wayland hosts over `igouss.relay`/SSH are deferred post-V1 behind `WaylandCompositorPort`) — including Electron/Chromium Wayland apps such as **Antigravity**, Zed, Ghostty, browsers, and CAD tools — inside a lightweight, owner-authenticated browser canvas in `igouss.workspace` (both as the global `gui` workspace surface and as a split pane via `PaneLayout` / `SessionParts`).

---

## 2. Phase 4 Pre-Implementation Spike (`[verify PH4]` Gate Before `S8`)

Before settling [`D7`](../docs/adr/D7-headless-hyprland-wayvnc-to-webcodecs.md) to `Accepted` and starting `S8`, run a 30-minute spike on pinned nixpkgs verifying:
1. Headless compositor startup without a physical session (GPU `/dev/dri/renderD128` + software fallback when no DRM node exists): compare modern Hyprland (Aquamarine `AQ_BACKEND=headless`, `AQ_DRM_DEVICES` — note legacy `WLR_*` variables are ignored by Aquamarine) against a minimal wlroots compositor (`labwc` or `sway`).
2. `wayvnc --unix-socket <short-0o700-path>` attaching reliably to the headless output with dynamic output resize (`320×240` → `3840×2160`) and Electron Wayland apps (`NIXOS_OZONE_WL=1`, `--ozone-platform=wayland`).
3. `grim` PNG capture and `wl-copy`/`wl-paste` clipboard round-trip inside the isolated `XDG_RUNTIME_DIR`.

Record the verified compositor choice and flags in `D7` and promote `D7` to `Accepted`.

---

## 3. Architecture & Transport Abstraction

### 3.1 Pure Core (`core/gui-session.ts`)
100% pure, synchronous, hostless Decider managing session lifecycle, viewport resize clamping, and command policy—with **zero** concrete adapter/transport names (`"wayvnc"` / `"webcodecs"`) leaking into domain types:

- **Session Phase Sum Type:**
  ```ts
  export type GuiSessionPhase =
    | { readonly kind: "stopped" }
    | { readonly kind: "starting"; readonly startedAt: number }
    | { readonly kind: "running"; readonly outputName: string; readonly width: number; readonly height: number }
    | { readonly kind: "stopping" }
    | { readonly kind: "failed"; readonly code: GuiFailureCode; readonly message: string };
  ```
- **Viewport Clamping:** Width clamped to `[320, 3840]`, height clamped to `[240, 2160]`, rounded to even integers (required by H.264/VA-API in V2 and harmless in V1).
- **App Launch Policy (Owner vs. Agent):**
  - **Human owner:** May launch any configured preset ID OR an explicit validated command string (non-empty, length-bounded, rejects NUL/control bytes).
  - **AI Agent (`worker`):** May launch **only** a Nix-pinned preset ID (`presetId` present in the configured preset allow-list). Arbitrary shell command strings from agents are always rejected (`refused`) so host GUI tools never become an arbitrary host-exec escape hatch around Gondolin sandboxes.

### 3.2 Headless Wayland Runtime (`WaylandCompositorPort`)
- Runs a dedicated, isolated headless compositor instance per GUI session (never colliding with a physical desktop login):
  - Isolated short `XDG_RUNTIME_DIR` (`mode: 0o700`, keeping Wayland & VNC UNIX socket paths well under the 107-byte `sun_path` limit).
  - GPU rendering when `/dev/dri/renderD128` is present; clean software rendering fallback in GPU-less VMs.
  - Zero compositor animations/blur/shadows; single virtual headless output dynamically resized on viewport changes.
  - Electron/Chromium Wayland presets (e.g., **Antigravity**): launched with `NIXOS_OZONE_WL=1`, `ELECTRON_OZONE_PLATFORM_HINT=wayland`, `--ozone-platform=wayland`, scoped strictly to the headless instance's `WAYLAND_DISPLAY`.
  - Window management & inspection via `WaylandCompositorPort` (`listClients`, `focusWindow`, `closeWindow`).
  - Agent screenshot capture: `grim -o <output> -` (PNG bytes returned to server, never touching host clipboard).

### 3.3 Swappable Streaming Backend (`GuiStreamPort`) & Browser Canvas (`GuiCanvasToken`)

Because RFB/noVNC bundles video + input + clipboard + resize into one protocol whereas WebCodecs `VideoDecoder` is video-only (requiring a separate input/clipboard control channel), V1→V2 swaps **both** the server `GuiStreamPort` and the client `GuiCanvasToken` while keeping `GuiSurface` chrome, `core/gui-session.ts`, and `igouss.workspace` integration unchanged:

| Version | Backend (`GuiStreamPort`) | Browser (`GuiCanvasToken`) | Why |
| :--- | :--- | :--- | :--- |
| **V1 (`S8`–`S9`)** | `wayvnc` bound to a **`0o700` Unix domain socket** attached to the headless output | Embedded **noVNC** canvas (bundled assets, zero CDN fetches) | Lightweight RAM/CPU footprint, instant keyboard/pointer/resize/clipboard over one RFB stream |
| **V2 (future upgrade)** | Dedicated Tier 1 Rust daemon (`ext_image_copy_capture_manager_v1` + VA-API H.264 + Wayland virtual input/clipboard control channel) over `0o700` Unix socket | WebCodecs `VideoDecoder` canvas + input/clipboard control bridge | 60 fps low-latency streaming with zero changes to `igouss.workspace`, `core/gui-session.ts`, or `GuiSurface` chrome |

### 3.4 Security & Auth Model (`INV-GUI-1`)
- `wayvnc` binds strictly to a **`0o700` Unix domain socket** inside the session's private runtime directory (never listening on a TCP port, eliminating local-process port probing).
- Pi Roam server facet exposes `/x/igouss.wayland-gui/ws/:sessionId` via Chord `Http`:
  - Verifies the caller is the authenticated **Pi owner** (same strict check as `pi-roam-rexweb` / `pi-roam-accounts`).
  - Enforces same-origin `Origin` / `Host` checks against `PI_ROAM_PUBLIC_URL` / localhost.
  - Rejects all unauthenticated, guest, or worker WebSocket upgrades with HTTP `403`.
  - Proxies binary frames between the browser WebSocket and the session's `0o700` Unix socket.
- Rides the existing Tailscale Serve HTTPS endpoint (`PI_ROAM_PUBLIC_URL`) with zero new public ports.

---

## 4. Workspace Integration & UX (`S9`)

- **Surface registration (unidirectional via `@igouss/pi-roam-workspace/contract.web`):** Contributes `{ id: "igouss.wayland-gui.gui", slug: "gui", capability: "gui", scope: "global", section: "infra", order: 20, title: "Linux Apps", component: GuiSurface }` to `WorkspaceSurfaces`.
- **Pane registration:** Contributes `igouss.wayland-gui.preview` to `WorkspacePaneProviders` (for `PaneLayout`) and `SessionParts` (for `SessionFrame`) so you can inspect a running Wayland app right beside an AI chat.
- **Toolbar controls:**
  - App launcher dropdown: pinned favorites (**Antigravity**, terminal, browser, custom `.desktop` discovery) + owner-only command input.
  - Running windows strip: switch/focus/close open windows inside the headless compositor session.
  - **Fit to Pane** (debounced viewport resize) + **Clipboard Sync** (`wl-copy`/`wl-paste`) + **Send Screenshot to Agent** (`grim` PNG → target session).
  - Session power controls: **Start**, **Restart**, **Stop** (idle auto-stop configurable).
- **Agent Code Mode Tools (`igouss__wayland_gui__*`, owner-session gated):**
  - `status`, `launch` (**preset IDs only**), `windows`, `screenshot` (lets AI inspect GUI state on request without raw display credentials or host shell exec).

---

## 5. Nix Packaging (`S10` in `igouss/devbox-nix`)

- Add `modules/pi-plugins/wayland-gui.nix` packaging `igouss/pi-roam-wayland-gui` with `@igouss/pi-roam-workspace` contract exports staged in `node_modules` and bundled `noVNC` static assets (zero runtime CDN fetches).
- Inject verified runtime binaries into `devbox.services.piRoam.extraPath` (selected compositor from PH4 spike + `pkgs.wayvnc` + `pkgs.wl-clipboard` + `pkgs.grim`).
- Provide declarative Nix options for pinned GUI app presets (`devbox.piPlugins.waylandGui.apps`, e.g., Antigravity preset ID, binary path, and Wayland flags).
