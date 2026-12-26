# Personal Workspace — Product Spec

Tier: 0 → 1 · Built-in Pi Roam shell (`pi.coding` + `Home`) + single generic TS bridge (`igouss.apps`) + polyglot standalone services over Tailscale `svc:*` HTTP/WS & `pi-env`/Gondolin ingress. *(All specs and ADRs are falsifiable assumptions — [`D9`](../docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md).)*

## 1. Purpose & Topology

- **Problem:** Daily work spans AI coding in Gondolin sandboxes, code editing, Kanban orchestration, multi-host terminals/Rex viewers, and native Linux Wayland GUI apps (both host desktop apps and isolated visual agent testing inside sandboxes)—without building or maintaining custom React/TypeScript UIs.
- **Success:** Compose unmodified Pi Roam (`pi.coding`, `Home`, App Switcher, ⌘K), unmodified community plugins (`rcarmo.editor`, `rcarmo.webterm`, `mitsuhiko.kanbanestrator`), existing `igouss/pi-roam-*` plugins, one generic `igouss.apps` bridge, and pure polyglot services (`pi-wayland-guid` in Rust, future Journal/Web IDE/CI-CD)—so new services need **zero TypeScript**.

| Context | Repo | Tech | Integration Boundary |
| :--- | :--- | :--- | :--- |
| **Shell, AI, Files, Terminals** | Upstream Pi Roam | Built-in `pi.coding` + `Home` | Native `PaneLayout`, `SessionFrame`, `CodingRailSections`, `HomeParts`, `SessionParts`, `LocationPicker`, `CodeMode`. |
| **Polyglot Bridge** | `igouss/pi-roam-apps` | ~120-LOC zero-dep TS | Discovers `GET /.well-known/pi-service.json`, auto-registers tiles/rail/iframes/`CodeMode` tools, handles universal `postMessage` envelope. |
| **Sandboxes** | `igouss/pi-roam-gondolin` | TS (`gondolin` SDK) | `Sandbox.fork`, `DiskCloner`, `SecretCloner`, built-in `LocationPicker` / Sandbox page. |
| **Rex & Viewers** | `igouss/pi-roam-rexweb` | Native `rexweb` + TS | Existing `SessionParts`, `FileViewers`, `igouss__rexweb__*` tools, Tailscale `svc:rexweb`. |
| **Wayland GUI** | `igouss/pi-wayland-gui` | Pure Rust (`profiles/RUST.md`, 0 TS) | `pi-wayland-guid` (`#![no_std]` core) over Tailscale `svc:gui` (host/remote) & Gondolin ingress (in-sandbox visual testing), self-registered via `igouss.apps`. |
| **Assembly** | `igouss/devbox-nix` | Nix | Pins plugins + compiled daemons, `devbox.ingress.services` (`svc:*`), `pi-plugins-live-smoke`. |

## 2. Requirements

### Built-In Shell & Unmodified Composition (`WSP-001`–`WSP-003`)
- **`WSP-001`** All workspace workflows run directly inside Pi Roam's built-in `pi.coding`, `Home`, App Switcher, and ⌘K on standard Places—zero custom `WorkspaceApp` shell, zero `WorkspacePlace`, zero cross-repo workspace contract staging (`D8`).
- **`WSP-002`** `rcarmo.editor` (`FileViewers` + `SessionParts`), `rcarmo.webterm` (`SessionParts`), `mitsuhiko.kanbanestrator`, and `igouss.rexweb` run unmodified in `devbox-nix` and boot cleanly together in `pi-plugins-live-smoke`. `[verify PH1]`
- **`WSP-003`** Multi-host session-less terminals (`This device`, Gondolin, Relay, SSH) use built-in `pi.terminals` (`KeptTerminals`), `pi.ssh`, and `rexweb` directly without duplicating terminal layout code.

### AI in Sandboxes (`WSP-020`–`WSP-024`, details: [`sandbox-fork-launcher.md`](sandbox-fork-launcher.md))
- **`WSP-020`** Starting a new AI session offers **Existing**, **New**, and **Fork** sandbox selection via Pi Roam's built-in `LocationPicker` (or Sandbox page), falling back cleanly when `igouss.gondolin` is disabled.
- **`WSP-021`** Selecting an existing sandbox binds the session directly without creating a new sandbox thing.
- **`WSP-022`** Creating a new sandbox provisions an `igouss.gondolin.sandbox` thing in the active place and binds the session to it.
- **`WSP-023`** `Sandbox.fork` clones the source `.qcow2` disk (from stopped disk, named checkpoint, or explicit `allowStopRunning: true` live checkpoint), copies settings, re-binds vault tokens server-side when policy permits, and leaves `source` untouched.
- **`WSP-024`** Invalid fork requests (missing checkpoint, running `Current` without `allowStopRunning`, missing RBAC/`Use`, or agent widening egress/mounts with `copySecrets: true`) reject with typed errors and leave disk, vault, and store unchanged.

### Wayland GUI Streaming (`WSP-060`–`WSP-064`, details: [`wayland-gui.md`](wayland-gui.md))
- **`WSP-060`** `pi-wayland-guid` exposes `GET /.well-known/pi-service.json` so `igouss.apps` auto-registers its `HomeParts` tile, `CodingRailSections` link, `SessionParts` side-pane, and preset-only `CodeMode` tools with zero per-service TS code.
- **`WSP-061`** Launching a Wayland app (e.g., Antigravity) starts the headless compositor + `wayvnc` inside `pi-wayland-guid` (private internal `0o700` socket), serves its framework-free canvas/toolbar UI directly over Tailscale HTTPS/WSS (`svc:gui`, `Tailscale-User-Login` + `LoadCredential` token, zero Node proxy hop), and restricts agent `launch` tools strictly to Nix-pinned preset IDs. `[verify PH3]`
- **`WSP-062`** Viewport resizes clamp to even integers in `[320, 3840] × [240, 2160]` and apply via `WaylandCompositorPort`.
- **`WSP-063`** **Send Screenshot to Agent** captures a PNG (`grim`) via `pi-wayland-guid` and sends it through the universal `igouss.apps` `postMessage` envelope into the selected AI session.
- **`WSP-064`** Running `pi-wayland-guid` inside a Gondolin sandbox (software-rendered headless compositor over Gondolin HTTP/WS ingress / `pi-env`) renders and screenshots isolated GUI/web test targets with zero host GUI exposure.

### Generic Polyglot Bridge & Context Bus (`WSP-080`–`WSP-081`)
- **`WSP-080`** `igouss.apps` auto-registers any standalone HTTP/WS service implementing `GET /.well-known/pi-service.json` (Journal, Web IDE, CI/CD—in Rust, Gleam, Roc, or native binaries) via `devbox-nix` config with **zero new TypeScript files**.
- **`WSP-081`** `igouss.apps`'s iframe host accepts a standardized 4-field `postMessage` envelope (`{ source, kind: "text" | "image" | "action", summary, payload }`) from trusted configured origins and routes it into the active Pi Roam session.

## 3. Invariants & Properties

- **`INV-FORK-1`**: `Sandbox.fork` never mutates `source`, never stops a running VM without `allowStopRunning: true`, and never leaks raw secrets.
- **`INV-FORK-2`**: Agent `Sandbox.fork` with `copySecrets: true` rejects any widening of egress or mount policy.
- **`INV-GUI-1`**: `pi-wayland-guid` binds loopback-only behind Tailscale `svc:gui` (or Gondolin ingress inside a sandbox), enforces `Tailscale-User-Login` / `LoadCredential` auth, confines `wayvnc` to an internal `0o700` Unix socket, and restricts agent `launch` to pinned preset IDs.
- **`INV-APP-1`**: `igouss.apps` validates `postMessage` origin strictly against configured service origins and never exposes server-side service bearer tokens to browsers or agents.
- **Properties:**
  - **`P1`** (`invariant`, covers `WSP-023, WSP-024, INV-FORK-1, INV-FORK-2`): Failed/rejected `Sandbox.fork` leaves zero orphaned disks, tokens, or things.
  - **`P2`** (`invariant`, covers `WSP-061, WSP-062, INV-GUI-1`): `#![no_std]` Rust `GuiSession::decide` stays transport-agnostic, clamps even dimensions in `[320, 3840] × [240, 2160]`, and blocks arbitrary agent commands.
  - **`P3`** (`invariant`, covers `WSP-080, WSP-081, INV-APP-1`): `igouss.apps` rejects untrusted `postMessage` origins and malformed `/.well-known/pi-service.json` manifests without breaking other registered services.

## 4. Vertical Slices

| Slice | Phase | Repo | Goal | Covers | Verification | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`S1`** | `PH1` | `devbox-nix` | Package & enable `rcarmo.editor` (and `[verify PH1]` `rcarmo.webterm`) alongside existing `kanbanestrator`, `gondolin`, `rexweb`, `relay` in built-in `pi.coding` + `Home` | `WSP-001, WSP-002, WSP-003` | `nix flake check` (`pi-plugins-live-smoke`) | `planned` |
| **`S2`** | `PH2` | `pi-roam-gondolin` | Pure `core/fork-plan.ts` + `Sandbox.fork` RPC, CoW clone, server-side secret cloning, `CodeMode` tool, offline twin tests | `WSP-023, WSP-024, INV-FORK-1, INV-FORK-2, P1` | `npm run check && npm run test:server` | `planned` |
| **`S3`** | `PH2` | `pi-roam-gondolin` | Fork launcher UI on Pi Roam's built-in `LocationPicker` / Sandbox page + `test:page` | `WSP-020, WSP-021, WSP-022, WSP-023` | `npm run check && npm test` | `planned` |
| **`S4`** | `PH3` | `pi-roam-apps` | Single generic zero-dep TS bridge (~120 LOC): reads `/.well-known/pi-service.json`, auto-registers tiles/rail/iframes/`CodeMode` tools, handles 4-field `postMessage` bus | `WSP-080, WSP-081, INV-APP-1, P3` | `npm run check && npm test` | `planned` |
| **`S5`** | `PH3` | `pi-wayland-gui` | PH3 compositor spike (settle `D7`) → pure Rust `pi-wayland-guid` (`profiles/RUST.md`, `#![no_std]` core, HTTP/WSS, internal `wayvnc`, `/.well-known/pi-service.json`, framework-free canvas UI, host + Gondolin sandbox modes) | `WSP-060, WSP-061, WSP-062, WSP-063, WSP-064, INV-GUI-1, P2` | `just gate` | `planned` |
| **`S6`** | `PH3` | `devbox-nix` | Package `igouss.apps` + `pi-wayland-guid` systemd service + Tailscale `svc:gui` + optional Gondolin guest binary + `pi-plugins-live-smoke` | `WSP-060, WSP-061, WSP-064, WSP-080` | `nix flake check` | `planned` |
| **`S7`** | `PH4` | `pi-journal` | Polyglot Journal service (Rust/Gleam/Roc, 0 TS) self-registering via `igouss.apps` | `WSP-080, WSP-081` | `nix flake check` | `backlog` |
| **`S8`** | `PH4` | `pi-web-ide` | Polyglot Web IDE (`openvscode-server` / `code-server` / Zed remote, 0 TS) via `igouss.apps` | `WSP-080` | `nix flake check` | `backlog` |
| **`S9`** | `PH4` | `pi-cicd` | Polyglot CI/CD service (Rust/Gleam, 0 TS) self-registering via `igouss.apps` + "Fix in forked sandbox" action | `WSP-080, WSP-081` | `nix flake check` | `backlog` |

## 5. ADRs, Open Questions & Non-Goals

- **ADRs:** [`D1`](../docs/adr/D1-builtin-pi-roam-and-polyglot-uis.md) · [`D2`](../docs/adr/D2-polyglot-services-and-thin-ts-adapters.md) · [`D3`](../docs/adr/D3-per-language-layout-and-gates.md) · [`D4`](../docs/adr/D4-pi-roam-things-and-vault-storage.md) · [`D5`](../docs/adr/D5-unmodified-community-plugins.md) · [`D6`](../docs/adr/D6-separate-repos-per-component.md) · [`D7`](../docs/adr/D7-rust-wayland-daemon-over-tailscale.md) *(Proposed)* · [`D8`](../docs/adr/D8-builtin-pi-roam-shell.md) · [`D9`](../docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md) · [`D10`](../docs/adr/D10-code-is-single-source-of-truth.md) · [`D11`](../docs/adr/D11-avoid-regex-use-proper-parsers.md) · [`D12`](../docs/adr/D12-test-behavior-via-small-public-api.md)
- **Open Questions:** `Q4a` (`PH4`): Web IDE backend (`openvscode-server` vs. `code-server` vs. Zed remote). `Q4b` (`PH4`): CI/CD scope (GitHub Actions vs. local Nix + GHA).
- **Non-Goals:** Custom React `WorkspaceApp` shell (`D8`); per-service TS adapter repos when `igouss.apps` suffices (`D2`); forking Pi Roam or community plugins; patching `superdao.journal`; Unix sockets as cross-component transport; multi-user collaborative GUI sharing or V1 audio streaming; custom DB/auth outside Pi Roam + Tailscale.
