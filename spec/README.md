# Personal Workspace (`igouss.workspace`) — Master Product Spec

Tier: 0 → 1 · Language(s): TypeScript (Pi Roam Chord plugin; future out-of-process Wayland V2 streamer may use Rust)

---

## 1. Purpose & Glossary

- **Problem:** Daily engineering work spans AI sessions in isolated sandboxes, code editing, Kanban task orchestration, daily work notes, multi-host VM/SSH shells, and native Linux Wayland/Hyprland GUI apps (such as Antigravity). Switching between disconnected apps and manually provisioning/cloning Gondolin VMs before starting an AI chat adds friction and breaks flow.
- **Success:** Opening a `WorkspacePlace` in Pi Roam launches the standalone `WorkspaceApp` with a persistent rail composing existing plugins (AI in Gondolin sandboxes with inline Existing/New/Fork selection, `rcarmo.editor`, `pi-kanban-orchestrator`, `superdao.journal`, multi-host Ghostty/SSH/Rex terminals, and `igouss.wayland-gui`) while allowing any surface or renderer to be added or swapped (e.g., Web IDE, CI/CD) without modifying `igouss.workspace`.
- **Terms:**
  - `WorkspacePlace`: Non-leaf Pi Roam workspace kind (`igouss.workspace.place`) whose `making` sets `opensWith: { kind: "app", app: WorkspaceApp }`.
  - `WorkspaceApp`: Standalone Pi Roam `appView` (`igouss.workspace.app`) drawing the full main area with a persistent rail, active surface, and optional split pane.
  - `Surface`: One top-level area registered in `WorkspaceSurfaces` (`id`, `section`, `order`, `title`, `icon`, `component`, optional `route`, `badge`, `replaces`).
  - `PaneProvider`: One dockable side/split pane registered in `WorkspacePaneProviders`.
  - `LaunchTarget`: Discriminated union selecting where a new AI session runs: `ExistingSandbox | NewSandbox | ForkSandbox`.
  - `SandboxForkRequest`: Server command cloning an existing `igouss.gondolin.sandbox` (from current state or named checkpoint) into a new sandbox thing with copied settings and re-bound vault secrets.
  - `GuiSession`: Managed headless Hyprland + `wayvnc` display session on a Linux host streaming Wayland/XWayland apps over an owner-authenticated Pi Roam WebSocket proxy.

---

## 2. Domain Model

### 2.1 Bounded Contexts & Repo Ownership

| Context | Repository | Owns | Depends On / ACL |
| :--- | :--- | :--- | :--- |
| **Workspace Shell** | `igouss/pi-roam-workspace` | `WorkspacePlace`, `WorkspaceApp`, `WorkspaceSurfaces` resolver, `WorkspaceRoute`, `SplitLayout`, built-in adapters (`ai`, `code`, `kanban`, `journal`, `terminals`) | Pi Roam core APIs; ACL `<HostedView>` over `BoardKind`, `JournalKind`, `pi.files` / `rcarmo.editor`, `pi.terminals` / `rcarmo.webterm`, `pi.ssh`, `igouss.relay` |
| **Sandbox Lifecycle** | `igouss/pi-roam-gondolin` | `Sandbox.fork`, CoW `.qcow2` cloning, server-side secret cloning, `SandboxStartPicker` | `@earendil-works/gondolin`, Pi Roam `Secrets`, `pi.environments.machine` |
| **Wayland GUI Streaming** | `igouss/pi-roam-wayland-gui` | `GuiSession` lifecycle, headless Hyprland controller, `GuiStreamTransport` (V1 `wayvnc`/noVNC, V2 VA-API WebCodecs), authenticated WS proxy, `gui` surface contribution | Hyprland (`AQ_BACKEND=headless`, `hyprctl`), `wayvnc`, `grim`, `wl-clipboard`, `igouss.workspace` `WorkspaceSurfaces` |
| **Packaging & Assembly** | `igouss/devbox-nix` | Flake inputs, Nix packaging of `rcarmo.editor`, `rcarmo.webterm`, `superdao.journal`, `pi-roam-workspace`, `pi-roam-wayland-gui`, `framework.nix` gates | Upstream plugin repos, `pi-suite` |

### 2.2 Pure Core Deciders & Commands

1. **Surface Registry Resolver (`core/surface-registry.ts`)**
   - Pure query/resolution: `resolveSurfaces(registered: readonly SurfaceDescriptor[]) -> ResolvedSurfaces { ordered, byId, warnings }`.
   - `replaces` semantics: deterministic replacement resolution; circular or duplicate replacements never crash and emit typed `SurfaceResolutionWarning` entries.
2. **Workspace Route & Split Layout (`core/workspace-route.ts`, `core/split-layout.ts`)**
   - `parseWorkspacePiece(piece: string) -> WorkspaceRoute | undefined` (trust boundary).
   - `formatWorkspacePiece(route: WorkspaceRoute) -> string`.
   - `SplitLayout` Decider: commands `OpenPane | ClosePane | ResizePane | SwapPane` → facts `PaneOpened | PaneClosed | PaneResized | PaneSwapped` | rejections `UnknownPaneProvider | InvalidSplitRatio`.
3. **Sandbox Launch & Fork Decider (`pi-roam-gondolin/core/fork-plan.ts`)** — detailed in [`spec/sandbox-fork-launcher.md`](sandbox-fork-launcher.md).
4. **Wayland GUI Session Decider (`pi-roam-wayland-gui/core/gui-session.ts`)** — detailed in [`spec/wayland-gui.md`](wayland-gui.md).

### 2.3 Outbound Ports & Failure Classes

| Port | Operations | Typed Failure Classes |
| :--- | :--- | :--- |
| `DiskCloner` (`pi-roam-gondolin`) | `cloneFromCheckpoint`, `snapshotAndCloneCurrent` | `transient` (IO busy), `permanent` (missing checkpoint/image), `refused` (disk quota / invalid path) |
| `SecretCloner` (`pi-roam-gondolin`) | `copyVaultTokens(sourceThing, targetThing)` | `transient` (vault unavailable), `refused` (caller lacks access) |
| `WaylandCompositorPort` (`pi-roam-wayland-gui`) | `startHeadless`, `resizeOutput`, `execApp`, `listClients`, `capturePng`, `stop` | `transient` (socket not ready), `permanent` (binary missing / compositor exited), `refused` (disallowed command) |
| `GuiStreamTransport` (`pi-roam-wayland-gui`) | `attach(output)`, `openSocket(req)`, `detach()` | `transient` (stream drop), `permanent` (encoder failure), `refused` (unauthorized principal) |

---

## 3. Requirements & Stories (EARS)

### 3.1 Standalone Workspace App & Component Model (`WSP-001`–`WSP-019`)

- **`WSP-001`** When a user creates a `WorkspacePlace`, the server shall set its `opensWith` to `{ kind: "app", app: WorkspaceApp }`.
  - **Story:** Given an editor creates a new `WorkspacePlace` named `"Personal"`, when `making` completes, then navigating to that workspace opens `igouss.workspace.app` rooted at `"Personal"`.
- **`WSP-002`** While `WorkspaceApp` renders a `WorkspacePlace`, the shell shall display every resolved `WorkspaceSurface` in the persistent rail grouped by section (`work`, `build`, `infra`) and ordered by `(order, id)`.
  - **Story:** Given registered surfaces `ai (work, 10)`, `code (build, 10)`, `kanban (work, 20)`, `journal (work, 30)`, `terminals (infra, 10)`, `gui (infra, 20)`, when `resolveSurfaces` runs, then the rail lists `work: [ai, kanban, journal]`, `build: [code]`, `infra: [terminals, gui]`.
- **`WSP-003`** When a plugin registers a `WorkspaceSurface` with `replaces: targetId`, the resolver shall render the replacement surface in `targetId`'s slot and omit the superseded surface.
  - **Story:** Given built-in `code` (`rcarmo.editor`) and a later plugin registering `web-ide` with `replaces: "code"`, when `resolveSurfaces` runs, then the `code` route and slot render `web-ide` and `rcarmo.editor`'s default surface is omitted.
- **`WSP-004`** If a URL piece names `~<surface-id>` where `<surface-id>` is not registered (for example its plugin is uninstalled or disabled), then `WorkspaceApp` shall render a non-crashing `SurfaceUnavailable` panel naming `<surface-id>` and a one-click action to return to the default surface (`ai`).
  - **Story:** Given `igouss.wayland-gui` is disabled, when the browser opens `/w/<ws>/-/~gui`, then `WorkspaceApp` renders `SurfaceUnavailable { surfaceId: "gui" }` without throwing a React error.
- **`WSP-005`** If a URL piece contains malformed segments or invalid characters, then `parseWorkspacePiece` shall return `undefined` without throwing and `WorkspaceApp` shall fall back to the default surface.
  - **Story:** Given piece `"~bad/../../??"`, when `parseWorkspacePiece` runs, then it returns `undefined`.
- **`WSP-006`** When the user navigates to `~settings` inside `WorkspaceApp`, the app shall render `<Settings target={focus} />` inside the workspace shell rather than leaving the app.
  - **Story:** Given focus is `WorkspacePlace`, when the user clicks Settings, then the route changes to `~settings` and the persistent rail remains mounted.
- **`WSP-007`** When the user opens a registered `WorkspacePaneProvider` beside an active surface, the `SplitLayout` decider shall clamp split ratios to `[0.2, 0.8]` and reject unregistered pane IDs with `UnknownPaneProvider { id }`.
  - **Story:** Given no open split pane, when `OpenPane { id: "terminal", ratio: 0.95 }`, then `PaneOpened { id: "terminal", ratio: 0.8 }`; when `OpenPane { id: "missing", ratio: 0.5 }`, then rejected `UnknownPaneProvider { id: "missing" }`.

### 3.2 AI in Sandboxes — Existing / New / Fork on Start (`WSP-020`–`WSP-039`)

*(Full server/UI specification in [`spec/sandbox-fork-launcher.md`](sandbox-fork-launcher.md).)*

- **`WSP-020`** When a user starts a new AI session in the `ai` surface, the launcher shall offer three explicit `LaunchTarget` modes before the first turn executes: **Existing sandbox**, **New sandbox**, and **Fork of existing sandbox**.
  - **Story:** Given two existing Gondolin sandboxes (`base-dev`, `rust-lab`), when the user opens New AI Session, then all three tabs (`Existing`, `New`, `Fork`) are selectable and keyboard-accessible.
- **`WSP-021`** When the user submits `LaunchTarget = ExistingSandbox { sandboxId, folder }`, the workspace shall create the session bound to `sandboxId` at `folder` without creating a new sandbox thing.
  - **Story:** Given `base-dev` exists, when launching with `ExistingSandbox { sandboxId: base-dev, folder: "/workspace" }`, then the new session's conversation location is `{ machine: base-dev, folder: "/workspace" }`.
- **`WSP-022`** When the user submits `LaunchTarget = NewSandbox { name, settings, folder }`, the workspace shall create a new `igouss.gondolin.sandbox` thing in the workspace place and bind the new AI session to it.
  - **Story:** Given valid defaults (`devbox-sandbox:latest`), when launching with `NewSandbox { name: "exp-1", ... }`, then sandbox `"exp-1"` is created and the session opens on `"exp-1"`.
- **`WSP-023`** When the user submits `LaunchTarget = ForkSandbox { source, point, name, folder }`, `igouss.gondolin` shall clone the source sandbox's `.qcow2` disk (from `Current` or `Checkpoint(name)`), copy its `SandboxSettings`, re-bind its `Secrets` vault tokens server-side into the new sandbox, and bind the new AI session to the fork while leaving the source sandbox unchanged.
  - **Story:** Given sandbox `base-dev` with checkpoint `"clean"` and vault secret `GITHUB_TOKEN`, when `ForkSandbox { source: base-dev, point: Checkpoint("clean"), name: "base-dev-fork" }` executes, then a new sandbox `base-dev-fork` exists with an independent `.qcow2` disk and its own vault token for `GITHUB_TOKEN`, `base-dev` is untouched, and no raw secret value is returned to the caller.
- **`WSP-024`** If `ForkSandbox` references a missing source sandbox, a missing checkpoint, or a caller without `Use` access on `ThisDevice`, then `igouss.gondolin` shall reject the command with a typed error (`SourceNotFound`, `CheckpointNotFound`, or `Forbidden`) and leave disk and store state unchanged.
  - **Story:** Given `base-dev` has no checkpoint `"nope"`, when `ForkSandbox { source: base-dev, point: Checkpoint("nope"), name: "f1" }`, then rejected `CheckpointNotFound { checkpoint: "nope" }` and no partial sandbox or disk folder remains.

### 3.3 Community Plugin Surfaces (`WSP-040`–`WSP-059`)

- **`WSP-040`** While `rcarmo.editor` is enabled, the `code` surface shall provide a machine selector (`This device`, Gondolin sandboxes, Relay machines, SSH hosts), a file browser (`pi.files`), and CodeMirror 6 + Shiki editing (`rcarmo.editor`) without modifying upstream `rcarmo.editor`. `[verify PH3]`
  - **Story:** Given `rcarmo.editor` is enabled and sandbox `base-dev` is running, when the user selects `base-dev` in the `code` surface and opens `/workspace/README.md`, then `rcarmo.editor` loads and saves edits over `pi-env`.
- **`WSP-041`** While `mitsuhiko/pi-kanban-orchestrator` is enabled, the `kanban` surface shall host the workspace's `BoardKind` thing via `<HostedView>` (creating or letting the user pick a board if none exists in the `WorkspacePlace`). `[verify PH2]`
  - **Story:** Given a `BoardKind` thing exists in `WorkspacePlace`, when navigating to `~kanban`, then `BoardView` renders inside `WorkspaceApp` and preserves card/diff sub-routes.
- **`WSP-042`** While `superdao.journal` is enabled, the `journal` surface shall host the workspace's `JournalKind` thing via `<HostedView>` and surface its due indicator via `WorkspaceStatusItems`. `[verify PH3]`
  - **Story:** Given `superdao.journal` is installed with a configured vault path, when navigating to `~journal`, then `JournalView` renders inside `WorkspaceApp` and morning/evening entries persist to the vault.
- **`WSP-043`** When the user opens the `terminals` surface, it shall list all reachable `pi.environments.machine` targets grouped by kind (`This device`, `Gondolin`, `Relay`, `SSH`), allow opening persistent Ghostty tabs (`pi.terminals` or `rcarmo.webterm`) on any target without creating an AI chat, and provide a quick-connect SSH launcher (`user@host` or `~/.ssh/config` alias).
  - **Story:** Given Gondolin sandbox `base-dev`, Relay host `fedora`, and SSH alias `aylmer`, when the user selects `fedora` in `terminals`, then a persistent kept-PTY tab opens on `fedora` and survives page reload.

### 3.4 Lightweight Wayland / Hyprland GUI Streaming (`WSP-060`–`WSP-079`)

*(Full specification in [`spec/wayland-gui.md`](wayland-gui.md).)*

- **`WSP-060`** When `igouss.wayland-gui` is installed, it shall register the `gui` surface in `WorkspaceSurfaces` and a `gui-preview` pane in `WorkspacePaneProviders`.
  - **Story:** Given both `igouss.workspace` and `igouss.wayland-gui` are enabled, when `WorkspaceApp` loads, then `"Linux Apps"` appears in the rail under `infra` without editing `igouss.workspace`.
- **`WSP-061`** When the owner launches a Wayland app (such as Antigravity or a configured desktop entry) in `igouss.wayland-gui`, the server shall ensure a headless Hyprland compositor (`AQ_BACKEND=headless`) and `wayvnc` stream are running, dispatch `hyprctl dispatch exec`, and proxy the stream over an owner-authenticated Pi Roam WebSocket route (`/x/igouss.wayland-gui/ws/:session`). `[verify PH4]`
  - **Story:** Given the signed-in owner clicks **Launch Antigravity**, when the session reaches `Running`, then the interactive canvas renders the app window, forwards keyboard/pointer/clipboard, and rejects unauthenticated or non-owner WebSocket upgrades with HTTP `403`.
- **`WSP-062`** When the browser viewport for a running `GuiSession` resizes, the client shall request a clamped output resize (`320×240` to `3840×2160`) applied via `hyprctl` so the Wayland app reflows cleanly.
  - **Story:** Given a running `GuiSession`, when the pane resizes to `1440×900`, then the virtual output updates to `1440×900` (clamped and debounced).
- **`WSP-063`** When the user clicks **Send Screenshot to Agent** on an active `GuiSession`, the plugin shall capture a PNG frame (`grim`) and attach/deliver it to the selected AI session.
  - **Story:** Given a running `GuiSession` and an active AI session, when **Send Screenshot to Agent** is triggered, then a PNG capture is attached to the target session draft/transcript.

### 3.5 Future Drop-In Extensibility (`WSP-080`–`WSP-089`)

- **`WSP-080`** Adding a future **Web IDE** plugin (`igouss.web-ide`) or **CI/CD** plugin (`igouss.cicd`) shall require zero code edits to `igouss.workspace`: registering in `WorkspaceSurfaces` (optionally with `replaces: "code"`), `WorkspacePaneProviders`, and `WorkspaceStatusItems` shall be sufficient.
  - **Story:** Given a mock third-party plugin registering `id: "ci"` (`section: "build"`) and `id: "ide"` (`replaces: "code"`), when `WorkspaceApp` mounts in a Chromium component test, then `ci` appears in the rail and `ide` replaces `code` cleanly.

---

## 4. Invariants & Properties

- **`INV-WSP-1`**: `core/*.ts` contains zero runtime imports of `node:*`, `react`, or `@earendil-works/*`, zero `async`/`Promise`, and zero ambient host globals. (Checked by `scripts/check-core-purity.mjs`.)
- **`INV-WSP-2`**: Every `WorkspaceRoute` returned by `parseWorkspacePiece` round-trips cleanly through `formatWorkspacePiece`.
- **`INV-WSP-3`**: Uninstalling or disabling any optional/community plugin never throws an unhandled render error in `WorkspaceApp`.
- **`INV-FORK-1`**: `Sandbox.fork` never mutates the source sandbox's disk, settings, or vault tokens, and never returns raw secret values in any RPC reply or browser state.
- **`INV-GUI-1`**: Every HTTP/WebSocket route in `igouss.wayland-gui` binds loopback-only upstream (`wayvnc` on `127.0.0.1`) and rejects non-owner principals with `403`.
- **Properties:**
  - **`P1`** (`round-trip`, covers `WSP-005, INV-WSP-2`): `parseWorkspacePiece(formatWorkspacePiece(r))` deep-equals `r` for all valid `WorkspaceRoute` values.
  - **`P2`** (`invariant`, covers `WSP-002, WSP-003, WSP-080`): `resolveSurfaces` always produces unique IDs, respects acyclic `replaces`, and never throws on cyclic/duplicate registrations.
  - **`P3`** (`facts-apply`, covers `WSP-007`): `SplitLayout.decide` never emits a fact that `SplitLayout.apply` marks `Impossible`, and ratio always remains in `[0.2, 0.8]`.
  - **`P4`** (`invariant`, covers `WSP-023, WSP-024, INV-FORK-1`): Failed `Sandbox.fork` leaves zero orphaned disk folders or vault tokens.
  - **`P5`** (`invariant`, covers `WSP-061, INV-GUI-1`): `GuiSession.decide` enforces valid phase transitions and never exposes an unauthenticated stream endpoint.

---

## 5. Vertical Slices

| Slice | Phase | Repo | Goal | Covers | Verification | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`S1`** | `PH1` | `pi-roam-gondolin` | Pure `fork-plan.ts` + `Sandbox.fork` server RPC, CoW `.qcow2` clone, server-side vault secret duplication, offline twin tests | `WSP-023, WSP-024, INV-FORK-1, P4` | `npm run check && npm run test:server` | `planned` |
| **`S2`** | `PH1` | `pi-roam-gondolin` | `SandboxStartPicker` UI (Existing / New / Fork + checkpoint selector) + Chromium `test:page` | `WSP-020, WSP-021, WSP-022, WSP-023` | `npm run check && npm test` | `planned` |
| **`S3`** | `PH2` | `pi-roam-workspace` | Plugin scaffold (`plugin.json`, `package.json`, `tsconfig.json`, `WorkspacePlace`, `WorkspaceApp`), pure `core/` (`surface-registry.ts`, `workspace-route.ts`, `split-layout.ts`), `WorkspaceSurfaces` registries + tests | `WSP-001..WSP-007, WSP-080, INV-WSP-1..3, P1..P3` | `just gate` (`check-core-purity`, `tsc`, `biome`, `pi-roam plugin check`, `test:server`, `test:page`) | `planned` |
| **`S4`** | `PH2` | `pi-roam-workspace` | `ai` surface integrating Pi Roam sessions + `SandboxStartPicker` from `pi-roam-gondolin` | `WSP-020..WSP-023` | Server + Chromium `test:page` | `planned` |
| **`S5`** | `PH2` | `pi-roam-workspace` | Built-in surface adapters: `code` (`pi.files` + `rcarmo.editor` ACL), `kanban` (`BoardKind` `<HostedView>`), `journal` (`JournalKind` `<HostedView>` + due badge) | `WSP-040, WSP-041, WSP-042` | Chromium `test:page` (including missing-plugin fallback) | `planned` |
| **`S6`** | `PH2` | `pi-roam-workspace` | `terminals` surface: grouped machine picker (`This device`, Gondolin, Relay, SSH), persistent Ghostty tabs (`pi.terminals` / `rcarmo.webterm`), quick-connect SSH | `WSP-043` | Server + Chromium `test:page` | `planned` |
| **`S7`** | `PH3` | `devbox-nix` | Package `rcarmo.editor` (with bundled CodeMirror 6 deps + enabled switch), `rcarmo.webterm`, `superdao.journal` (declarative `profile.ts`), and `pi-roam-workspace` | `WSP-040..WSP-043` | `nix flake check` (`pi-plugin-*` + `pi-plugins-live-smoke`) | `planned` |
| **`S8`** | `PH4` | `pi-roam-wayland-gui` | New repo + pure `gui-session.ts` Decider + headless Hyprland & `wayvnc` adapter + owner-authenticated WS proxy + in-memory twin tests | `WSP-061, WSP-062, INV-GUI-1, P5` | `just gate` | `planned` |
| **`S9`** | `PH4` | `pi-roam-wayland-gui` | Embedded noVNC canvas, app catalog/presets (including Antigravity), dynamic viewport resize, **Send Screenshot to Agent**, `WorkspaceSurfaces` + `WorkspacePaneProviders` registration | `WSP-060, WSP-062, WSP-063` | Chromium `test:page` + live Hyprland smoke test | `planned` |
| **`S10`** | `PH4` | `devbox-nix` | Package `pi-roam-wayland-gui` + Nix Wayland runtime deps (`hyprland`, `wayvnc`, `wl-clipboard`, `grim`) | `WSP-060..WSP-063` | `nix flake check` + `pi-plugins-live-smoke` | `planned` |
| **`S11`** | `PH5` | `pi-roam-web-ide` *(future)* | Drop-in Web IDE surface (`openvscode-server` / `code-server` over `pi.ports` / Gondolin ingress) | `WSP-080` | `nix flake check` | `backlog` |
| **`S12`** | `PH5` | `pi-roam-cicd` *(future)* | Drop-in CI/CD surface (GitHub Actions / Nix checks / PRs + "Fix in forked sandbox") | `WSP-080` | `nix flake check` | `backlog` |

---

## 6. Decisions, Open Questions & Non-Goals

### Decided (`docs/adr/`)
- **`D1`** ([ADR](docs/adr/D1-react-elanor-over-effect-ui.md)): React + Elanor inside Pi Roam web facets.
- **`D2`** ([ADR](docs/adr/D2-chord-zero-dep-over-effect-runtime.md)): Zero-dep strict TS + Chord inside plugin facets.
- **`D3`** ([ADR](docs/adr/D3-flat-plugin-layout-with-core-purity-gate.md)): Flat plugin layout (`framework.nix`) + mechanical `core/` purity check.
- **`D4`** ([ADR](docs/adr/D4-pi-roam-things-and-vault-storage.md)): Pi Roam `Things`, `Store`, and `Secrets` vault as storage adapters.
- **`D5`** ([ADR](docs/adr/D5-community-plugins-behind-surface-acls.md)): Adopt community plugins unmodified behind `WorkspaceSurfaces` ACLs (`rcarmo.editor`, `superdao.journal`, `pi-kanban-orchestrator`, `rcarmo.webterm`).
- **`D6`** ([ADR](docs/adr/D6-separate-repos-per-component.md)): Separate GitHub repo per independent component, assembled in `devbox-nix`.
- **`D7`** ([ADR](docs/adr/D7-headless-hyprland-wayvnc-to-webcodecs.md)): Lightweight headless Hyprland + `wayvnc`/noVNC in V1 behind `GuiStreamTransport`, upgradable to VA-API H.264 + WebCodecs in V2.

### Open Questions (Ask Before Settling)
- **`Q1` (`PH3`)**: Preferred home-relative vault directory for `superdao.journal` in `devbox-nix` (default candidate: `~/journal` or `~/Documents/vault`).
- **`Q2` (`PH2`)**: Whether `WorkspaceApp` should offer to set itself as `DefaultApp` on fresh installs or stay opt-in via Home tile / App Switcher / `Opens with` on `WorkspacePlace`.
- **`Q3` (`PH4`)**: Whether `igouss.wayland-gui` V1 should target `This device` only first, or immediately support remote Wayland hosts over `igouss.relay` / SSH forwards in `S9`.
- **`Q4` (`PH5`)**: Preferred Web IDE backend (`openvscode-server` vs. `code-server` vs. Zed remote) and CI/CD forge scope (GitHub Actions only vs. local Nix checks + GitHub Actions).

### Non-Goals (For Now)
- Forking or reimplementing `rcarmo.editor`, `superdao.journal`, or `mitsuhiko/pi-kanban-orchestrator`.
- Multi-user collaborative GUI desktop sharing (V1 `igouss.wayland-gui` is strictly owner-only).
- Custom audio streaming in `igouss.wayland-gui` V1 (deferred to V2 WebRTC/WebCodecs if needed).
- Building a separate database or auth layer outside Pi Roam's `Things` / `Secrets` / `igouss.accounts`.
