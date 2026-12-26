# Personal Workspace (`igouss.workspace`) — Master Product Spec

Tier: 0 → 1 · Language(s): TypeScript (Pi Roam Chord plugin; future out-of-process Wayland V2 streamer may use Rust)

> **Working Assumption Policy ([`D9`](../docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md)):** Every requirement and ADR in this repository is a falsifiable working assumption. If reality, upstream Pi Roam, or implementation evidence contradicts a spec or ADR, **fix the assumption at the source**—never write shims or workarounds to obey stale docs.

---

## 1. Purpose & Glossary

- **Problem:** Daily engineering work spans AI sessions in isolated sandboxes, code editing, Kanban task orchestration, daily work notes, multi-host VM/SSH shells, and native Linux Wayland GUI apps (such as Antigravity). Switching between disconnected apps and manually provisioning/cloning Gondolin VMs before starting an AI chat adds friction and breaks flow.
- **Success:** Opening **any** standard Pi Roam Place in the standalone `WorkspaceApp` (`igouss.workspace.app`, via `Opens with`, Home tile, or App Switcher) presents a persistent rail over Pi Roam's native `PaneLayout` and `SessionFrame`—composing AI in Gondolin sandboxes (inline Existing/New/Fork selection), `pi.files` + `rcarmo.editor`, `mitsuhiko.kanbanestrator`, multi-host `pi.terminals` (`KeptTerminals`) / `igouss.rexweb` / SSH, and `igouss.wayland-gui`—while allowing new surfaces (e.g., Journal, Web IDE, CI/CD) to drop in with zero edits to `igouss.workspace`.
- **Terms:**
  - `WorkspaceApp`: Standalone Pi Roam `appView` (`igouss.workspace.app`, `extendIntoTitleBar: true`) operating on any standard Pi Roam Place (`root` / `focus`), drawing a persistent rail, active surface, and Pi Roam's native `PaneLayout` splits/tabs.
  - `Surface`: One top-level area registered in `WorkspaceSurfaces` (`id: "<plugin>.<short>"`, `slug`, `scope: "place" | "global"`, optional `capability`, `section`, `order`, `title`, `icon`, `component`, optional `route`, `badge`).
  - `PaneProvider`: One dockable pane registered in `WorkspacePaneProviders` (`id: "<plugin>.<short>"`) rendered inside Pi Roam's `PaneLayout`.
  - `SandboxLauncherToken`: Public Chord `ComponentToken` exported by `igouss.workspace`'s `contract.web.ts` and implemented inward by `igouss.gondolin` (`SandboxStartPicker`) via `componentOf(..., { replaces: true })`.
  - `LaunchTarget`: Discriminated union selecting where a new AI session runs: `ExistingSandbox | NewSandbox | ForkSandbox`.
  - `SandboxForkRequest`: `Sandbox.fork` server RPC cloning an existing `igouss.gondolin.sandbox` (from stopped current disk, explicit stop-and-checkpoint of running VM, or named checkpoint) into a new sandbox thing with copied settings and policy-checked server-side vault secret cloning.
  - `GuiSession`: Managed headless Wayland + `wayvnc` display session on a Linux host streaming Wayland/XWayland apps over an owner-authenticated Pi Roam WebSocket proxy to a `0o700` Unix domain socket.

---

## 2. Domain Model

### 2.1 Bounded Contexts & Unidirectional Repo Ownership

| Context | Repository | Owns | Dependency Direction |
| :--- | :--- | :--- | :--- |
| **Workspace Shell** | `igouss/pi-roam-workspace` | `WorkspaceApp`, `WorkspaceSurfaces` resolver, `WorkspaceRoute`, `PaneLayout` host, built-in surface adapters (`ai`, `code`, `kanban`, `journal`, `terminals`), public zero-dep contract exports (`contract.ts`, `contract.web.ts`) | Depends **only** on `@earendil-works/pi-roam` (zero runtime npm deps; zero imports of `igouss.gondolin`, `igouss.wayland-gui`, or any community plugin). Composes community plugins strictly via `<HostedView>`, `SessionFrame`, `pi.files`/`FileViewers`, and `pi.terminals`. |
| **Sandbox Lifecycle** | `igouss/pi-roam-gondolin` | `Sandbox.fork`, disk cloning (`DiskCloner`), server-side secret cloning (`SecretCloner`), `SandboxStartPicker` contributed inward to `SandboxLauncherToken` / `LocationPicker` | Depends on `@earendil-works/gondolin`, `@earendil-works/pi-roam`, and `@igouss/pi-roam-workspace/contract.web` (token only). |
| **Wayland GUI Streaming** | `igouss/pi-roam-wayland-gui` | `GuiSession` lifecycle (`core/gui-session.ts`), `WaylandCompositorPort`, `GuiStreamPort` + `GuiCanvasToken`, owner-only WS proxy (`0o700` Unix socket), `gui` surface contribution | Depends on `@earendil-works/pi-roam`, Wayland runtime binaries, and `@igouss/pi-roam-workspace/contract.web` (registries only). |
| **Packaging & Assembly** | `igouss/devbox-nix` | Flake inputs, Nix packaging of community & first-party plugins, cross-repo contract staging, `framework.nix` eval/core checks + `pi-plugins-live-smoke` | Pins and assembles all repos declaratively. |

### 2.2 Pure Core Deciders & Resolvers (`core/*.ts`)

1. **Surface Registry Resolver (`core/surface-registry.ts`)**
   - Pure query/resolution: `resolveSurfaces(registered: readonly SurfaceDescriptor[], preferences: SurfacePreferences) -> ResolvedSurfaces { ordered, byId, bySlug, preferredByCapability, warnings }`.
   - Enforces namespaced `<plugin>.<short>` IDs, valid non-reserved URL slugs, deterministic duplicate-slug disambiguation (never silently dropping a plugin), `place` vs. `global` scope metadata, and capability coexistence with user-selected defaults.
2. **Workspace Route Parser & Formatter (`core/workspace-route.ts`)**
   - `parseWorkspacePiece(piece: string) -> WorkspaceRoute | undefined` (strict trust boundary).
   - `formatWorkspacePiece(route: WorkspaceRoute) -> string`.
   - Multi-pane layout state delegates directly to Pi Roam's `PaneLayout` (`parsePaneTree` / `applyPaneEdit` / `usePageSlot`), eliminating a duplicate custom split Decider.
3. **Sandbox Fork Planner (`pi-roam-gondolin/core/fork-plan.ts`)** — detailed in [`spec/sandbox-fork-launcher.md`](sandbox-fork-launcher.md).
4. **Wayland GUI Session Decider (`pi-roam-wayland-gui/core/gui-session.ts`)** — detailed in [`spec/wayland-gui.md`](wayland-gui.md).

### 2.3 Outbound Ports & Failure Classes

| Port | Operations | Typed Failure Classes |
| :--- | :--- | :--- |
| `DiskCloner` (`pi-roam-gondolin`) | `cloneFromCheckpoint`, `cloneStoppedDisk`, `quiesceAndCloneRunning` | `transient` (IO busy), `permanent` (missing checkpoint/image), `refused` (disk quota / invalid path / running without `allowStopRunning`) |
| `SecretCloner` (`pi-roam-gondolin`) | `copyVaultTokens(sourceThing, targetThing)` | `transient` (vault unavailable), `refused` (caller lacks access or agent policy violation) |
| `WaylandCompositorPort` (`pi-roam-wayland-gui`) | `startHeadless`, `resizeOutput`, `execPreset`, `execOwnerCommand`, `listClients`, `capturePng`, `stop` | `transient` (socket not ready), `permanent` (binary missing / compositor exited), `refused` (disallowed command or unknown preset) |
| `GuiStreamPort` (`pi-roam-wayland-gui`) | `attach(output, unixSocketPath)`, `openSocket(req)`, `detach()` | `transient` (stream drop), `permanent` (encoder/server failure), `refused` (unauthorized principal) |

---

## 3. Requirements & Stories (EARS)

### 3.1 Standalone Workspace App & Component Model (`WSP-001`–`WSP-019`)

- **`WSP-001`** When a user opens any standard Pi Roam Place in `WorkspaceApp` (via `Opens with`, App Switcher, or Home tile — staying opt-in rather than calling `Things.offerDefaultApp`), `WorkspaceApp` shall mount the persistent rail and active surface scoped to that place without requiring a proprietary `WorkspacePlace` kind.
  - **Story:** Given an existing standard Pi Roam Place `"Personal"` with `Opens with` set to `igouss.workspace.app`, when the user navigates to `"Personal"`, then `WorkspaceApp` opens rooted at `"Personal"` with zero place migration and without overriding Pi's default home app.
- **`WSP-002`** While `WorkspaceApp` renders, the shell shall display every resolved `WorkspaceSurface` in the persistent rail grouped by section (`work`, `build`, `infra`), ordered by `(order, id)`, and visibly respecting each surface's `scope` (`place` vs. `global`).
  - **Story:** Given registered surfaces `igouss.workspace.ai (work, 10, place)`, `igouss.workspace.code (build, 10, place)`, `igouss.workspace.kanban (work, 20, place)`, `igouss.workspace.terminals (infra, 10, global)`, and `igouss.wayland-gui.gui (infra, 20, global)`, when `resolveSurfaces` runs, then the rail lists `work: [ai, kanban]`, `build: [code]`, `infra: [terminals, gui]`, and switching places updates `place`-scoped surfaces while preserving `global`-scoped surfaces.
- **`WSP-003`** When multiple plugins register surfaces for the same `capability` (for example `igouss.workspace.code` and `igouss.web-ide.ide` both declaring `capability: "code"`), the resolver shall keep both accessible in the rail, disambiguate any duplicate `slug` deterministically with a typed warning, and route capability defaults according to user preference.
  - **Story:** Given `igouss.workspace.code` (`slug: "code"`) and `igouss.web-ide.ide` (`slug: "ide"`, `capability: "code"`) with user preference `code -> igouss.web-ide.ide`, when `resolveSurfaces` runs, then both `~code` and `~ide` remain reachable and default "Open in Code" dispatches to `igouss.web-ide.ide`.
- **`WSP-004`** If a URL piece names `~<slug>` where `<slug>` is not registered (for example its plugin is uninstalled or disabled), then `WorkspaceApp` shall render a non-crashing `SurfaceUnavailable` panel naming `<slug>` and a one-click action to return to the default surface (`ai`).
  - **Story:** Given `igouss.wayland-gui` is disabled, when the browser opens `/w/<ws>/-/~gui`, then `WorkspaceApp` renders `SurfaceUnavailable { slug: "gui" }` without throwing a React error.
- **`WSP-005`** If a URL piece contains malformed segments, reserved collisions, or invalid characters, then `parseWorkspacePiece` shall return `undefined` without throwing and `WorkspaceApp` shall fall back to the default surface.
  - **Story:** Given piece `"~bad/../../??"`, when `parseWorkspacePiece` runs, then it returns `undefined`.
- **`WSP-006`** When the user navigates to `~settings` inside `WorkspaceApp`, the app shall render `<Settings target={focus} />` inside the workspace shell (`settingsPiece`) rather than leaving the app.
  - **Story:** Given focus is a Pi Roam Place, when the user clicks Settings, then the route changes to `~settings` and the persistent rail remains mounted.
- **`WSP-007`** When the user opens, splits, reorders, or closes panes from registered `WorkspacePaneProviders`, `WorkspaceApp` shall delegate layout management to Pi Roam's native `PaneLayout` (`/v1/web/layout`) persisted in `usePageSlot` (`parsePaneTree` / `applyPaneEdit`) and gracefully hide panes whose provider is unregistered.
  - **Story:** Given a persisted pane tree referencing `"igouss.wayland-gui.preview"` and `igouss.wayland-gui` is disabled, when `WorkspaceApp` renders `PaneLayout`, then the remaining panes render cleanly with zero console errors.

### 3.2 AI in Sandboxes — Existing / New / Fork on Start (`WSP-020`–`WSP-039`)

*(Full server/UI specification in [`spec/sandbox-fork-launcher.md`](sandbox-fork-launcher.md).)*

- **`WSP-020`** When a user starts a new AI session in the `ai` surface, `WorkspaceApp` shall render `SandboxLauncherToken` (implemented inward by `igouss.gondolin`, falling back cleanly to Pi Roam's built-in `LocationPicker` if `igouss.gondolin` is disabled) offering three explicit `LaunchTarget` modes before the first turn executes: **Existing sandbox**, **New sandbox**, and **Fork of existing sandbox**.
  - **Story:** Given `igouss.gondolin` is enabled and two sandboxes (`base-dev`, `rust-lab`) exist, when the user opens New AI Session, then all three tabs (`Existing`, `New`, `Fork`) are selectable; when `igouss.gondolin` is disabled, the built-in machine picker renders without error.
- **`WSP-021`** When the user submits `LaunchTarget = ExistingSandbox { sandboxId, folder }`, the workspace shall create the session bound to `sandboxId` at `folder` without creating a new sandbox thing.
  - **Story:** Given `base-dev` exists, when launching with `ExistingSandbox { sandboxId: base-dev, folder: "/workspace" }`, then the new session's conversation location is `{ machine: base-dev, folder: "/workspace" }` and active sessions render inside Pi Roam's `SessionFrame`.
- **`WSP-022`** When the user submits `LaunchTarget = NewSandbox { name, settings, folder }`, the workspace shall create a new `igouss.gondolin.sandbox` thing in the active place and bind the new AI session to it.
  - **Story:** Given valid defaults (`devbox-sandbox:latest`), when launching with `NewSandbox { name: "exp-1", ... }`, then sandbox `"exp-1"` is created and the session opens on `"exp-1"`.
- **`WSP-023`** When the user submits `LaunchTarget = ForkSandbox { source, point, name, allowStopRunning, copySecrets, folder }`, `Sandbox.fork` in `igouss.gondolin` shall clone the source sandbox's `.qcow2` disk (instantly from a stopped disk or named checkpoint; or stop-and-checkpoint only when `allowStopRunning: true`), copy its `SandboxSettings`, re-bind its `Secrets` vault tokens server-side into the new sandbox when `copySecrets: true` and policy permits, and bind the new AI session to the fork while leaving the source sandbox's disk, settings, and tokens unchanged.
  - **Story:** Given sandbox `base-dev` with checkpoint `"clean"` and vault secret `GITHUB_TOKEN`, when `source.fork({ targetWorkspace, point: Checkpoint("clean"), name: "base-dev-fork", copySecrets: true })` executes, then a new sandbox `base-dev-fork` exists with an independent `.qcow2` disk and its own vault token for `GITHUB_TOKEN`, `base-dev` is untouched and remains running if live, and no raw secret value is returned to the caller.
- **`WSP-024`** If `Sandbox.fork` references a missing checkpoint, attempts to fork a running sandbox's `Current` disk with `allowStopRunning !== true`, lacks `edit`/`manage` on `source` or `make` on `targetWorkspace` or `Use` on `ThisDevice`, or an agent attempts `copySecrets: true` while widening egress/mount settings, then `igouss.gondolin` shall reject the command with a typed error (`CheckpointNotFound`, `SourceRunningRequiresConfirmation`, `Forbidden`, or `AgentSecretPolicyViolation`) and leave disk and store state completely unchanged.
  - **Story:** Given `base-dev` is running and an agent calls `fork` with `point: Current, allowStopRunning: false`, then rejected `SourceRunningRequiresConfirmation`; when an agent calls `fork` with `copySecrets: true` and an added `allowedHosts` entry, then rejected `AgentSecretPolicyViolation` with zero disk or vault side effects.

### 3.3 Community & Native Plugin Surfaces (`WSP-040`–`WSP-059`)

- **`WSP-040`** While `rcarmo.editor` is enabled, the `code` surface (`scope: "place"`) shall compose Pi Roam's native `pi.files` (`FilesPane` + `FilePane` + `FileViewers`) with a machine selector (`This device`, Gondolin sandboxes, Relay machines, SSH hosts) so `rcarmo.editor`'s `Edit` viewer works unmodified over `pi-env`, and `rcarmo.editor`'s side-pane works natively inside `SessionFrame` in the `ai` surface. `[verify PH3]`
  - **Story:** Given `rcarmo.editor` is enabled and sandbox `base-dev` is running, when the user selects `base-dev` in the `code` surface and opens `/workspace/README.md`, then `FilePane` activates `rcarmo.editor`'s `Edit` viewer over `pi-env`; if `rcarmo.editor` is disabled, `pi.files` built-in viewers still work.
- **`WSP-041`** While `mitsuhiko.kanbanestrator` is enabled, the `kanban` surface (`scope: "place"`) shall discover and host the active place's `"mitsuhiko.kanbanestrator.board"` thing via `<HostedView>` without importing `mitsuhiko.kanbanestrator` source/contracts. `[verify PH2]`
  - **Story:** Given a `"mitsuhiko.kanbanestrator.board"` thing exists in the active place, when navigating to `~kanban`, then `<HostedView>` renders the board inside `WorkspaceApp` and preserves card/diff inner routes.
- **`WSP-042`** *(Deferred — `superdao.journal` skipped in favor of a future native Pi Roam journal)* When a future journal plugin registers a surface with `capability: "journal"` and `scope: "global"` in `WorkspaceSurfaces`, `WorkspaceApp` shall display it in the `work` section with zero code edits to `igouss.workspace`.
  - **Story:** Given a mock journal plugin registering `id: "igouss.journal.journal"` (`slug: "journal"`, `capability: "journal"`, `scope: "global"`, `section: "work"`), when `WorkspaceApp` mounts, then `~journal` renders without modifying `igouss.workspace`.
- **`WSP-043`** When the user opens the `terminals` surface (`scope: "global"`), it shall list all reachable `pi.environments.machine` targets grouped by kind (`This device`, `Gondolin`, `Relay`, `SSH`), allow opening persistent session-less Ghostty tabs via Pi Roam's native `pi.terminals` (`KeptTerminals`) or `igouss.rexweb` on any target without creating an AI chat, and provide a quick-connect SSH launcher (`user@host` or `~/.ssh/config` alias). (`rcarmo.webterm` remains available natively inside `SessionFrame` `SessionParts` in the `ai` surface.)
  - **Story:** Given Gondolin sandbox `base-dev`, Relay host `fedora`, and SSH alias `aylmer`, when the user selects `fedora` in `terminals`, then a persistent kept-PTY tab opens on `fedora` and survives page reload without creating an AI session.

### 3.4 Lightweight Wayland GUI Streaming (`WSP-060`–`WSP-079`)

*(Full specification in [`spec/wayland-gui.md`](wayland-gui.md). V1 targets **`This device` only** behind `WaylandCompositorPort`; remote Wayland hosts over `igouss.relay` / SSH are deferred post-V1.)*

- **`WSP-060`** When `igouss.wayland-gui` is installed, it shall register the `igouss.wayland-gui.gui` surface (`slug: "gui"`, `scope: "global"`, `section: "infra"`) in `WorkspaceSurfaces` and `igouss.wayland-gui.preview` in `WorkspacePaneProviders` (plus `SessionParts`).
  - **Story:** Given both `igouss.workspace` and `igouss.wayland-gui` are enabled, when `WorkspaceApp` loads, then `"Linux Apps"` appears in the rail under `infra` without editing `igouss.workspace`.
- **`WSP-061`** When the owner launches a Wayland app (such as Antigravity or a configured desktop entry) on `This device` in `igouss.wayland-gui`, the server shall ensure the headless Wayland compositor and `wayvnc` bound to a **`0o700` Unix domain socket** are running, launch the app, and proxy the stream over an owner-authenticated Pi Roam WebSocket route (`/x/igouss.wayland-gui/ws/:session`), while restricting any agent-invoked `launch` tool strictly to pinned Nix preset IDs. `[verify PH4]`
  - **Story:** Given the signed-in owner clicks **Launch Antigravity**, when the session reaches `Running`, then the interactive canvas renders the app window, forwards keyboard/pointer/clipboard, and rejects unauthenticated or non-owner WebSocket upgrades with HTTP `403`; an agent passing an arbitrary shell command to `launch` is rejected `refused`.
- **`WSP-062`** When the browser viewport for a running `GuiSession` resizes, the client shall request a clamped even-dimension output resize (`320×240` to `3840×2160`) applied via `WaylandCompositorPort` so the Wayland app reflows cleanly.
  - **Story:** Given a running `GuiSession`, when the pane resizes to `1440×900`, then the virtual output updates to `1440×900` (clamped and debounced).
- **`WSP-063`** When the user clicks **Send Screenshot to Agent** on an active `GuiSession`, the plugin shall capture a PNG frame (`grim`) and attach/deliver it to the selected AI session.
  - **Story:** Given a running `GuiSession` and an active AI session, when **Send Screenshot to Agent** is triggered, then a PNG capture is attached to the target session draft/transcript.

### 3.5 Future Drop-In Extensibility (`WSP-080`–`WSP-089`)

- **`WSP-080`** Adding a future **Web IDE** plugin (`igouss.web-ide`) or **CI/CD** plugin (`igouss.cicd`) shall require zero code edits to `igouss.workspace`: contributing to `WorkspaceSurfaces` (with namespaced `id`, `slug`, `scope`, and optional `capability`), `WorkspacePaneProviders`, and `WorkspaceStatusItems` via `@igouss/pi-roam-workspace/contract.web` shall be sufficient.
  - **Story:** Given mock third-party plugins registering `id: "igouss.cicd.ci"` (`slug: "ci"`, `section: "build"`, `scope: "place"`) and `id: "igouss.web-ide.ide"` (`slug: "ide"`, `capability: "code"`, `section: "build"`, `scope: "place"`), when `WorkspaceApp` mounts in a Chromium component test, then both `ci` and `ide` appear alongside `code` cleanly.

---

## 4. Invariants & Properties

- **`INV-WSP-1`**: `core/**/*.ts` contains zero imports of `node:*`, bare Node builtins, `react`, or `@earendil-works/*` (runtime or type), zero `async`/`Promise`, zero ambient host globals, and zero `@ts-ignore`/`any` escapes. (Enforced by `scripts/check-architecture.mjs`.)
- **`INV-WSP-2`**: Every `WorkspaceRoute` returned by `parseWorkspacePiece` round-trips cleanly through `formatWorkspacePiece`.
- **`INV-WSP-3`**: `igouss.workspace` never imports sibling or community plugin internals, and uninstalling or disabling any optional/community plugin never throws an unhandled render error in `WorkspaceApp`. (Import boundary enforced by `scripts/check-architecture.mjs`.)
- **`INV-FORK-1`**: `Sandbox.fork` never mutates the source sandbox's disk, settings, or vault tokens, never silently stops a running VM without explicit `allowStopRunning: true`, and never returns raw secret values in any RPC reply or browser state.
- **`INV-FORK-2`**: Agent-initiated `Sandbox.fork` with `copySecrets: true` cannot widen egress/mount policy (`allowedHosts`, `allowedInternalHosts`, `tcpMaps`, `sshEgress`, `mounts`), preventing secret exfiltration via fork-and-widen.
- **`INV-GUI-1`**: Every HTTP/WebSocket route in `igouss.wayland-gui` connects to `wayvnc` strictly over a `0o700` Unix domain socket (never an open TCP port), rejects non-owner principals with `403`, and restricts agent `launch` calls to pinned preset IDs only.
- **Properties:**
  - **`P1`** (`round-trip`, covers `WSP-005, INV-WSP-2`): `parseWorkspacePiece(formatWorkspacePiece(r))` deep-equals `r` for all valid `WorkspaceRoute` values.
  - **`P2`** (`invariant`, covers `WSP-002, WSP-003, WSP-080`): `resolveSurfaces` always produces unique namespaced IDs and unique URL slugs, preserves coexisting capabilities under user preference, and never throws on duplicate/malformed registrations.
  - **`P3`** (`invariant`, covers `WSP-004, WSP-007, INV-WSP-3`): Disabling any subset of optional surfaces/panes never throws during `WorkspaceApp` render and leaves all remaining panes usable.
  - **`P4`** (`invariant`, covers `WSP-023, WSP-024, INV-FORK-1, INV-FORK-2`): Failed or rejected `Sandbox.fork` leaves zero orphaned disk folders, vault tokens, or half-baked `Sandbox` things, and never violates agent secret-inheritance policy.
  - **`P5`** (`invariant`, covers `WSP-061, WSP-062, INV-GUI-1`): `GuiSession.decide` stays transport-agnostic, enforces valid phase transitions, clamps dimensions to even integers in `[320, 3840] × [240, 2160]`, and never permits arbitrary agent shell commands.

---

## 5. Vertical Slices

| Slice | Phase | Repo | Goal | Covers | Verification | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`S0`** | `PH0` | `pi-roam-workspace` | Zero-dep public contract scaffold (`plugin.json`, `package.json` with `./contract` & `./contract.web`, `tsconfig.json`, `plugin.ts`, `contract.ts`, `contract.web.ts` with `WorkspaceSurfaces`, `WorkspacePaneProviders`, `WorkspaceStatusItems`, `WorkspaceLauncherActions`, and `SandboxLauncherToken`) so `S2` has a stable contract target | `WSP-002, WSP-003, WSP-020, WSP-080, INV-WSP-1, INV-WSP-3` | `just check` (`check-architecture`, `tsc`, `biome`, `pi-roam plugin check`) | `done` |
| **`S1`** | `PH1` | `pi-roam-gondolin` | Pure `core/fork-plan.ts` + `Sandbox.fork` server RPC, safe live-VM confirmation, disk staging + CoW clone, policy-checked secret cloning, offline twin tests | `WSP-023, WSP-024, INV-FORK-1, INV-FORK-2, P4` | `npm run check && npm run test:server` | `planned` |
| **`S2`** | `PH1` | `pi-roam-gondolin` | `SandboxStartPicker` UI (Existing / New / Fork + checkpoint selector + running-VM warning) contributed via `SandboxLauncherToken` / `LocationPicker` + Chromium `test:page` | `WSP-020, WSP-021, WSP-022, WSP-023` | `npm run check && npm test` | `planned` |
| **`S3`** | `PH2` | `pi-roam-workspace` | Full `WorkspaceApp` over `PaneLayout` (`web.tsx`, opt-in via Home tile / App Switcher / `Opens with`), pure `core/` (`surface-registry.ts`, `workspace-route.ts`), persistent rail, Settings face, and Chromium `test:page` | `WSP-001, WSP-002, WSP-003, WSP-004, WSP-005, WSP-006, WSP-007, WSP-042, WSP-080, INV-WSP-1, INV-WSP-2, INV-WSP-3, P1, P2, P3` | `just gate` (`check-architecture`, `tsc`, `biome`, `pi-roam plugin check`, `test:server`, `test:page`) | `done` |
| **`S4`** | `PH2` | `pi-roam-workspace` | `ai` surface (`scope: "place"`) integrating Pi Roam `SessionFrame` + `SandboxLauncherToken` (with built-in `LocationPicker` fallback) | `WSP-020, WSP-021, WSP-022, WSP-023` | Server + Chromium `test:page` | `planned` |
| **`S5`** | `PH2` | `pi-roam-workspace` | Built-in surface adapters: `code` (`pi.files` `FilesPane`/`FilePane` + `rcarmo.editor` `FileViewers`) and `kanban` (`"mitsuhiko.kanbanestrator.board"` `<HostedView>`) | `WSP-040, WSP-041` | Chromium `test:page` (including missing-plugin fallback) | `planned` |
| **`S6`** | `PH2` | `pi-roam-workspace` | `terminals` surface (`scope: "global"`): grouped machine picker (`This device`, Gondolin, Relay, SSH), persistent session-less Ghostty tabs (`pi.terminals` `KeptTerminals` / `igouss.rexweb`), quick-connect SSH | `WSP-043` | Server + Chromium `test:page` | `planned` |
| **`S7`** | `PH3` | `devbox-nix` | Package `rcarmo.editor`, `rcarmo.webterm`, and `pi-roam-workspace` using the refactored `framework.nix` contract staging & `devbox.pi.enablePlugins` (`superdao.journal` deferred) | `WSP-040, WSP-041, WSP-043` | `nix flake check` (`pi-plugin-*` + `pi-plugins-live-smoke`) | `planned` |
| **`S8`** | `PH4` | `pi-roam-wayland-gui` | Headless compositor spike (settle `D7`) → new repo + pure `core/gui-session.ts` + `This device` compositor & `wayvnc` (`0o700` Unix socket) adapter + owner-only WS proxy + twin tests | `WSP-061, WSP-062, INV-GUI-1, P5` | `just gate` | `planned` |
| **`S9`** | `PH4` | `pi-roam-wayland-gui` | Embedded `noVNC` canvas (`GuiCanvasToken`), app presets (including Antigravity), dynamic viewport resize, **Send Screenshot to Agent**, `WorkspaceSurfaces` + `WorkspacePaneProviders` + `SessionParts` registration | `WSP-060, WSP-062, WSP-063` | Chromium `test:page` + live headless smoke test | `planned` |
| **`S10`** | `PH4` | `devbox-nix` | Package `pi-roam-wayland-gui` + Nix Wayland runtime deps + `@igouss/pi-roam-workspace` contract staging | `WSP-060, WSP-061, WSP-062, WSP-063` | `nix flake check` + `pi-plugins-live-smoke` | `planned` |
| **`S11`** | `PH5` | `pi-roam-web-ide` *(future)* | Drop-in Web IDE surface (`capability: "code"`, `slug: "ide"`, coexisting with `rcarmo.editor`) | `WSP-080` | `nix flake check` | `backlog` |
| **`S12`** | `PH5` | `pi-roam-cicd` *(future)* | Drop-in CI/CD surface (`capability: "ci"`, `slug: "ci"`, GitHub Actions / Nix checks / PRs + "Fix in forked sandbox") | `WSP-080` | `nix flake check` | `backlog` |

---

## 6. Decisions, Open Questions & Non-Goals

### Architecture Decision Records (`docs/adr/`)
- **`D1`** *(Accepted)* ([ADR](docs/adr/D1-react-elanor-over-effect-ui.md)): React + Elanor inside Pi Roam web facets.
- **`D2`** *(Accepted)* ([ADR](docs/adr/D2-chord-zero-dep-over-effect-runtime.md)): Zero-dep strict TS + Chord inside plugin facets.
- **`D3`** *(Accepted)* ([ADR](docs/adr/D3-flat-plugin-layout-with-core-purity-gate.md)): Flat plugin layout + `core/` purity & fitness gates aligned with `framework.nix`.
- **`D4`** *(Accepted)* ([ADR](docs/adr/D4-pi-roam-things-and-vault-storage.md)): Pi Roam `Things`, `Store`, and `Secrets` vault as storage adapters.
- **`D5`** *(Accepted)* ([ADR](docs/adr/D5-community-plugins-behind-surface-acls.md)): Compose community plugins unmodified strictly through their native Pi Roam contracts.
- **`D6`** *(Accepted)* ([ADR](docs/adr/D6-separate-repos-per-component.md)): Separate repos with unidirectional zero-dep contract sharing (`igouss/pi-roam-workspace` is public so downstream CI resolves `./contract` and `./contract.web` cleanly).
- **`D7`** *(Proposed — pending PH4 spike)* ([ADR](docs/adr/D7-headless-hyprland-wayvnc-to-webcodecs.md)): Headless Wayland compositor (`This device` in V1) + `wayvnc`/noVNC (`0o700` Unix socket) behind `GuiStreamPort` & `GuiCanvasToken`, upgradable to VA-API WebCodecs in V2.
- **`D8`** *(Accepted)* ([ADR](docs/adr/D8-standalone-workspace-app-on-pi-roam-primitives.md)): Standalone `WorkspaceApp` (`appView`, opt-in via Home tile / App Switcher / `Opens with`) built directly on Pi Roam's native `PaneLayout`, `SessionFrame`, and standard Places.
- **`D9`** *(Accepted)* ([ADR](docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md)): All ADRs and specs are falsifiable working assumptions—fix bad assumptions at the source rather than working around them.
- **`D10`** *(Accepted)* ([ADR](docs/adr/D10-code-is-single-source-of-truth.md)): Code is the single source of truth—never document what can be derived from code; keep docs strictly to intent, boundaries, and decisions not in code.

### Settled Product Preferences (Previously `Q1`–`Q3`, `Q5`)
- **`WorkspaceApp` activation (`Q2`):** Opt-in via Home tile, App Switcher, and `Opens with` (do not call `Things.offerDefaultApp`).
- **Journal (`Q1`):** Skip/defer `superdao.journal` (avoid `profile.ts` Nix patching; plan a native Pi Roam journal plugin later via `WorkspaceSurfaces`).
- **Wayland GUI V1 host scope (`Q3`):** Target `This device` only in V1 behind `WaylandCompositorPort`; add remote Wayland hosts over `igouss.relay`/SSH later.
- **Public contract repo (`Q5`):** `igouss/pi-roam-workspace` is `PUBLIC` so downstream CI resolves `./contract` and `./contract.web` cleanly.

### Open Questions (Ask Before Settling)
- **`Q4a` (`PH5`)**: Preferred Web IDE backend (`openvscode-server` vs. `code-server` vs. Zed remote) — deferred until Phase 5.
- **`Q4b` (`PH5`)**: Preferred CI/CD forge scope (GitHub Actions only vs. local Nix checks + GitHub Actions) — deferred until Phase 5.

### Non-Goals (For Now)
- Packaging or source-patching `superdao.journal` (`profile.ts` workaround skipped in favor of a future native Pi Roam journal).
- Forking or reimplementing `rcarmo.editor` or `mitsuhiko.kanbanestrator`, or shimming `rcarmo.webterm` outside `SessionFrame`.
- Introducing a proprietary `WorkspacePlace` thing kind or custom 2-pane split layout engine outside Pi Roam's `PaneLayout`.
- Remote Wayland host streaming or multi-user collaborative GUI desktop sharing in `igouss.wayland-gui` V1 (V1 is strictly `This device`, owner-only).
- Custom audio streaming in `igouss.wayland-gui` V1 (deferred to V2 WebRTC/WebCodecs if needed).
- Building a separate database or auth layer outside Pi Roam's `Things` / `Secrets` / `igouss.accounts`.
