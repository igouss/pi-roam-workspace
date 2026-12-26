# Personal Workspace — Product Spec

Tier: 0 → 1 · Built-in Pi Roam shell + one generic TS bridge (`igouss.apps`) + standalone polyglot services over Tailscale & sandbox HTTP/WS ingress. *(Falsifiable assumptions — [`D9`](../docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md).)*

## 1. Purpose

Unify AI coding in Gondolin sandboxes, code editing, Kanban orchestration, multi-host terminals/viewers, and native Linux Wayland GUI apps (on host and inside sandboxes) without maintaining custom React shells or per-service TS wrappers (`D1`, `D2`, `D8`).

## 2. Requirements

### Built-In Shell & Composition (`WSP-001`–`WSP-003`)
- **`WSP-001`** All workspace workflows run inside Pi Roam's built-in shell with zero custom `WorkspaceApp` or cross-repo contract staging (`D8`).
- **`WSP-002`** Community plugins (`rcarmo.editor`, `rcarmo.webterm`, `mitsuhiko.kanbanestrator`) and `igouss.rexweb` run unmodified in `devbox-nix` and boot cleanly together in live smoke checks. `[verify PH1]`
- **`WSP-003`** Multi-host terminals reuse built-in Pi Roam terminals, SSH, and `rexweb` without duplicating terminal UI.

### AI in Sandboxes (`WSP-020`–`WSP-024`, details: [`sandbox-fork-launcher.md`](sandbox-fork-launcher.md))
- **`WSP-020`** Starting an AI session offers Existing, New, and Fork sandbox choices through built-in Pi Roam pickers, degrading cleanly when `igouss.gondolin` is disabled.
- **`WSP-021`** Selecting an existing sandbox binds the session directly without creating a new sandbox.
- **`WSP-022`** Creating a new sandbox provisions a sandbox entity in the active place and binds the session.
- **`WSP-023`** Forking clones the source disk (stopped disk, named checkpoint, or explicitly confirmed live checkpoint), copies settings and permitted secrets server-side, and leaves `source` untouched.
- **`WSP-024`** Invalid or unauthorized fork requests (including agent egress/mount widening with inherited secrets) reject with typed errors and leave disk, secrets, and state unchanged.

### Wayland GUI Streaming (`WSP-060`–`WSP-064`, details: [`wayland-gui.md`](wayland-gui.md))
- **`WSP-060`** `pi-wayland-guid` self-registers its UI entries and preset-only agent tools via `GET /.well-known/pi-service.json` with zero per-service TS code.
- **`WSP-061`** Launching a Wayland app supervises a headless compositor + private stream backend, serves its UI directly over authenticated HTTPS/WSS (zero Node proxy hop), and restricts agent launches to configured preset IDs. `[verify PH3]`
- **`WSP-062`** Viewport resizes clamp to valid compositor bounds in pure core logic before applying.
- **`WSP-063`** **Send Screenshot to Agent** captures the active GUI output and routes it into the selected AI session via the `igouss.apps` `postMessage` bus.
- **`WSP-064`** Running `pi-wayland-guid` inside a Gondolin sandbox (software-rendered over sandbox ingress) renders and screenshots isolated test targets with zero host GUI exposure.

### Generic Polyglot Bridge (`WSP-080`–`WSP-081`)
- **`WSP-080`** `igouss.apps` auto-registers any standalone HTTP/WS service exposing `GET /.well-known/pi-service.json` via Nix config with zero new TS files.
- **`WSP-081`** `igouss.apps` accepts a structured `postMessage` envelope strictly from configured trusted origins and forwards context into the active Pi Roam session.

## 3. Invariants & Properties

- **`INV-FORK-1`**: Forking never mutates `source`, never stops a running VM without explicit confirmation, and never exposes raw secrets.
- **`INV-FORK-2`**: Agent forks inheriting secrets reject any widening of egress or mount policy.
- **`INV-GUI-1`**: `pi-wayland-guid` binds loopback-only behind authenticated ingress, keeps child compositor/stream IPC private, and restricts agent launches to configured presets.
- **`INV-APP-1`**: `igouss.apps` enforces strict `postMessage` origin checks and keeps server-side service tokens out of browsers and agents.
- **Properties:**
  - **`P1`** (`invariant`, covers `WSP-023, WSP-024, INV-FORK-1, INV-FORK-2`): Failed or rejected forks leave zero orphaned disks, tokens, or entities.
  - **`P2`** (`invariant`, covers `WSP-061, WSP-062, INV-GUI-1`): Pure core `GuiSession` stays transport-agnostic, clamps viewport dimensions, and blocks arbitrary agent commands.
  - **`P3`** (`invariant`, covers `WSP-080, WSP-081, INV-APP-1`): `igouss.apps` rejects untrusted origins and malformed manifests without breaking healthy services.

## 4. Vertical Slices

| Slice | Phase | Repo | Goal | Covers | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`S1`** | `PH1` | `devbox-nix` | Package & enable unmodified community plugins alongside existing plugins in built-in Pi Roam | `WSP-001, WSP-002, WSP-003` | `planned` |
| **`S2`** | `PH2` | `pi-roam-gondolin` | Pure fork planner, `Sandbox.fork` RPC, disk/secret cloning, offline twin tests | `WSP-023, WSP-024, INV-FORK-1, INV-FORK-2, P1` | `planned` |
| **`S3`** | `PH2` | `pi-roam-gondolin` | Fork launcher UI on built-in Pi Roam pickers/pages | `WSP-020, WSP-021, WSP-022, WSP-023` | `planned` |
| **`S4`** | `PH3` | `pi-roam-apps` | Generic zero-dep TS bridge for `/.well-known/pi-service.json` and `postMessage` bus | `WSP-080, WSP-081, INV-APP-1, P3` | `planned` |
| **`S5`** | `PH3` | `pi-wayland-gui` | PH3 spike (settle `D7`) → pure Rust `pi-wayland-guid` (host + sandbox modes) | `WSP-060, WSP-061, WSP-062, WSP-063, WSP-064, INV-GUI-1, P2` | `planned` |
| **`S6`** | `PH3` | `devbox-nix` | Package `igouss.apps` + `pi-wayland-guid` service/ingress + optional sandbox guest binary | `WSP-060, WSP-061, WSP-064, WSP-080` | `planned` |
| **`S7`** | `PH4` | `pi-journal` | Standalone polyglot Journal service via `igouss.apps` | `WSP-080, WSP-081` | `backlog` |
| **`S8`** | `PH4` | `pi-web-ide` | Standalone Web IDE service via `igouss.apps` | `WSP-080` | `backlog` |
| **`S9`** | `PH4` | `pi-cicd` | Standalone CI/CD service via `igouss.apps` | `WSP-080, WSP-081` | `backlog` |

## 5. ADRs, Open Questions & Non-Goals

- **ADRs:** [`D1`](../docs/adr/D1-builtin-pi-roam-and-polyglot-uis.md) · [`D2`](../docs/adr/D2-polyglot-services-and-thin-ts-adapters.md) · [`D3`](../docs/adr/D3-per-language-layout-and-gates.md) · [`D4`](../docs/adr/D4-pi-roam-things-and-vault-storage.md) · [`D5`](../docs/adr/D5-unmodified-community-plugins.md) · [`D6`](../docs/adr/D6-separate-repos-per-component.md) · [`D7`](../docs/adr/D7-rust-wayland-daemon-over-tailscale.md) *(Proposed)* · [`D8`](../docs/adr/D8-builtin-pi-roam-shell.md) · [`D9`](../docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md) · [`D10`](../docs/adr/D10-code-is-single-source-of-truth.md) · [`D11`](../docs/adr/D11-avoid-regex-use-proper-parsers.md) · [`D12`](../docs/adr/D12-test-behavior-via-small-public-api.md)
- **Open Questions:** `Q4a` (`PH4`): Web IDE backend (`openvscode-server` vs. `code-server` vs. Zed remote). `Q4b` (`PH4`): CI/CD scope (GitHub Actions vs. local Nix + GHA).
- **Non-Goals:** Custom React shell (`D8`); per-service TS wrapper repos (`D2`); forking Pi Roam or community plugins; cross-component Unix sockets; multi-user GUI sharing or V1 audio; custom DB/auth outside Pi Roam + Tailscale.
