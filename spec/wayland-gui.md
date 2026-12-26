# Phase 4 Spec — Lightweight Wayland / Hyprland GUI Plugin (`igouss/pi-roam-wayland-gui`)

Target repo: `igouss/pi-roam-wayland-gui` (new private repo created when starting `PH4`) · Plugin ID: `igouss.wayland-gui` · Slices: `S8`, `S9`, `S10`

---

## 1. Goal

Run native Linux Wayland and Hyprland desktop applications — including Electron/Chromium Wayland apps such as **Antigravity**, Zed, Ghostty, browsers, and CAD tools — inside a lightweight, owner-authenticated browser canvas in `igouss.workspace` (both as a full `gui` workspace surface and as a split side pane beside an AI chat).

---

## 2. Architecture & Transport Abstraction

### 2.1 Pure Core (`core/gui-session.ts`)
Synchronous Decider managing session lifecycle, viewport resize clamping, and command policy:

- **Session Phase Sum Type:**
  ```ts
  export type GuiSessionPhase =
    | { readonly kind: "stopped" }
    | { readonly kind: "starting"; readonly startedAt: number }
    | { readonly kind: "running"; readonly outputName: string; readonly width: number; readonly height: number; readonly transport: "wayvnc" | "webcodecs" }
    | { readonly kind: "stopping" }
    | { readonly kind: "failed"; readonly code: GuiFailureCode; readonly message: string };
  ```
- **Viewport Clamping:** Width clamped to `[320, 3840]`, height clamped to `[240, 2160]`, rounded to even integers (required by H.264/VA-API in V2 and harmless in V1).
- **App Launch Policy:** Validates app preset IDs or explicit command strings (non-empty, length-bounded, rejects NUL/control bytes).

### 2.2 Headless Hyprland Runtime (`WaylandCompositorPort`)
- Runs a dedicated, isolated headless Hyprland instance per GUI session (never colliding with a physical desktop login):
  - Environment: `AQ_BACKEND=headless`, `WLR_BACKENDS=headless`, `XDG_RUNTIME_DIR=<short runtime dir>` (note: keep `TMPDIR`/runtime socket paths short so Wayland/Hyprland UNIX socket paths stay well under the 107-byte `sun_path` limit, as proven in `igouss/nestland`).
  - GPU rendering: uses `/dev/dri/renderD128` (`AQ_DRM_DEVICES`) when present; falls back cleanly to software rendering (`WLR_RENDERER=pixman` / llvmpipe) in headless VMs without a GPU. `[verify PH4]` verify exact Hyprland/Aquamarine env vars on pinned nixpkgs Hyprland version.
  - Minimal headless `hyprland.conf`: zero blur/shadows/animations, single virtual headless output created and resized via `hyprctl keyword monitor ...` / `hyprctl output create headless`.
  - Electron/Chromium Wayland presets (e.g., **Antigravity**): launched with `NIXOS_OZONE_WL=1`, `ELECTRON_OZONE_PLATFORM_HINT=wayland`, `--ozone-platform=wayland`, plus `WAYLAND_DISPLAY` and `HYPRLAND_INSTANCE_SIGNATURE` scoped strictly to the headless instance.
  - Window management & inspection: `hyprctl clients -j`, `hyprctl dispatch exec`, `hyprctl dispatch focuswindow`, `hyprctl dispatch closewindow`.
  - Agent screenshot capture: `grim -o <output> -` (PNG bytes returned to server, never touching host clipboard).

### 2.3 Swappable Streaming Transport (`GuiStreamTransport`)

| Version | Transport | Server Component | Browser Component | Why |
| :--- | :--- | :--- | :--- | :--- |
| **V1 (`S8`–`S9`)** | RFB over WebSocket | `wayvnc 127.0.0.1:<ephemeral-port>` attached to headless Hyprland output | Embedded **noVNC** canvas inside `GuiSurface` | Zero custom C/FFmpeg bindings, lightweight RAM/CPU footprint, instant keyboard/pointer/resize/clipboard support |
| **V2 (future upgrade)** | H.264 VA-API over WebSocket | Dedicated Tier 1 Rust daemon (`ext_image_copy_capture_manager_v1` + VA-API H.264, reusing `igouss/phonepad` architecture) over loopback Unix socket | WebCodecs `VideoDecoder` canvas | 60 fps low-latency streaming with zero changes to `igouss.workspace` or `GuiSurface` chrome |

### 2.4 Security & Auth Model (`INV-GUI-1`)
- `wayvnc` binds strictly to `127.0.0.1` on an ephemeral loopback port with a per-session random secret/token (or Unix socket where supported). `[verify PH4]`
- Pi Roam server facet exposes `/x/igouss.wayland-gui/ws/:sessionId` via Chord `Http`:
  - Verifies the caller is the authenticated **Pi owner** (same strict check as `pi-roam-rexweb` / `pi-roam-accounts`).
  - Enforces same-origin `Origin` / `Host` checks against `PI_ROAM_PUBLIC_URL` / localhost.
  - Rejects all unauthenticated, guest, or worker WebSocket upgrades with HTTP `403`.
  - Proxies binary frames between the browser WebSocket and loopback `wayvnc` TCP/Unix socket.
- Rides your existing Tailscale Serve HTTPS endpoint (`PI_ROAM_PUBLIC_URL`) with zero new public ports.

---

## 3. Workspace Integration & UX (`S9`)

- **Surface registration:** Contributes `{ id: "gui", section: "infra", order: 20, title: "Linux Apps", component: GuiSurface }` to `WorkspaceSurfaces` (exported by `igouss.workspace`).
- **Side pane registration:** Contributes `gui-preview` to `WorkspacePaneProviders` (and `SessionParts`) so you can inspect a running Wayland app right beside an AI chat.
- **Toolbar controls:**
  - App launcher dropdown: pinned favorites (**Antigravity**, terminal, browser, custom `.desktop` discovery) + arbitrary command input.
  - Running windows strip (`hyprctl clients -j`): switch/focus/close open windows inside the headless Hyprland session.
  - **Fit to Pane** (debounced viewport resize) + **Clipboard Sync** (`wl-copy`/`wl-paste`) + **Send Screenshot to Agent** (`grim` PNG → target session).
  - Session power controls: **Start**, **Restart**, **Stop** (idle auto-stop configurable).
- **Agent Code Mode Tools (`igouss__wayland_gui__*`, owner-gated):**
  - `status`, `launch`, `windows`, `screenshot` (lets AI inspect GUI state on request without raw display credentials).

---

## 4. Nix Packaging (`S10` in `igouss/devbox-nix`)

- Add `modules/pi-plugins/wayland-gui.nix` packaging `igouss/pi-roam-wayland-gui`.
- Inject runtime binaries into `devbox.services.piRoam.extraPath`:
  - `pkgs.hyprland`
  - `pkgs.wayvnc`
  - `pkgs.wl-clipboard`
  - `pkgs.grim`
- Provide declarative Nix options for pinned GUI app presets (`devbox.piPlugins.waylandGui.apps`, e.g., Antigravity launch command & flags).
