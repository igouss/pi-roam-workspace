# Personal Workspace — Product Spec

Tier: 0 → 1 · Built-in Pi Roam shell + one generic TS bridge (`igouss.apps`) + standalone polyglot services over Tailscale & sandbox HTTP/WS ingress. *(Falsifiable assumptions — [`adr:specs-and-adrs-are-falsifiable-assumptions`](../docs/adr/specs-and-adrs-are-falsifiable-assumptions.md).)*

## 1. Purpose

Unify AI coding in Gondolin sandboxes, code editing, Kanban orchestration, multi-host terminals/viewers, and native Linux Wayland GUI apps (on host and inside sandboxes) without maintaining custom React shells or per-service TS wrappers (`adr:builtin-pi-roam-and-polyglot-uis`, `adr:polyglot-services-and-thin-ts-adapters`, `adr:builtin-pi-roam-shell`).

## 2. Requirements

### Built-In Shell & Composition
- **`req:shell.builtin_composition`** All workspace workflows run inside Pi Roam's built-in shell with zero custom `WorkspaceApp` or cross-repo contract staging (`adr:builtin-pi-roam-shell`).
- **`req:shell.unmodified_community_plugins`** Community plugins (`rcarmo.editor`, `rcarmo.webterm`, `mitsuhiko.kanbanestrator`) and `igouss.rexweb` run unmodified in `devbox-nix` and boot cleanly together in live smoke checks. `[verify PH1]`
- **`req:shell.reuse_multihost_terminals`** Multi-host terminals reuse built-in Pi Roam terminals, SSH, and `rexweb` without duplicating terminal UI.

### AI in Sandboxes (details: [`sandbox-fork-launcher.md`](sandbox-fork-launcher.md))
- **`req:fork.launcher_choices`** Starting an AI session offers Existing, New, and Fork sandbox choices through built-in Pi Roam pickers, degrading cleanly when `igouss.gondolin` is disabled.
- **`req:fork.bind_existing_sandbox`** Selecting an existing sandbox binds the session directly without creating a new sandbox.
- **`req:fork.create_new_sandbox`** Creating a new sandbox provisions a sandbox entity in the active place and binds the session.
- **`req:fork.clone_preserves_source`** Forking clones the source disk (stopped disk, named checkpoint, or explicitly confirmed live checkpoint), copies settings and permitted secrets server-side, and leaves `source` untouched.
- **`req:fork.reject_invalid_requests`** Invalid or unauthorized fork requests (including agent egress/mount widening with inherited secrets) reject with typed errors and leave disk, secrets, and state unchanged.

### Wayland GUI Streaming (details: [`wayland-gui.md`](wayland-gui.md))
- **`req:gui.self_register_manifest`** `pi-wayland-guid` self-registers its UI entries and preset-only agent tools via `GET /.well-known/pi-service.json` with zero per-service TS code.
- **`req:gui.headless_stream_and_presets`** Launching a Wayland app supervises a headless compositor + private stream backend, serves its UI directly over authenticated HTTPS/WSS (zero Node proxy hop), and restricts agent launches to configured preset IDs. `[verify PH3]`
- **`req:gui.clamp_viewport_bounds`** Viewport resizes clamp to valid compositor bounds in pure core logic before applying.
- **`req:gui.send_screenshot_to_agent`** **Send Screenshot to Agent** captures the active GUI output and routes it into the selected AI session via the `igouss.apps` `postMessage` bus.
- **`req:gui.sandbox_software_mode`** Running `pi-wayland-guid` inside a Gondolin sandbox (software-rendered over sandbox ingress) renders and screenshots isolated test targets with zero host GUI exposure.

### Generic Polyglot Bridge
- **`req:apps.auto_register_services`** `igouss.apps` auto-registers any standalone HTTP/WS service exposing `GET /.well-known/pi-service.json` via Nix config with zero new TS files.
- **`req:apps.trusted_postmessage_bus`** `igouss.apps` accepts a structured `postMessage` envelope strictly from configured trusted origins and forwards context into the active Pi Roam session.

### Epistemic CI/CD & Change-ID Review
- **`req:cicd.run_attestation_ledger`** `pi-cicd` records fail-closed run attestations bound to `jj` Change-IDs, `igouss/hashid` targets (`requirements.toon` `format: 3`), and claim-strength lattice outcomes, self-registering its UI via `igouss.apps` (`GET /.well-known/pi-service.json`).
- **`req:cicd.change_id_review_join`** Reviewing a `jj` Change-ID joins attestations and review comments deterministically across rebases and reports merge readiness only when the latest attestation is verified, comments are resolved, and the verdict is approved.

## 3. Invariants & Properties

- **`inv:fork.source_immutable`**: Forking never mutates `source`, never stops a running VM without explicit confirmation, and never exposes raw secrets.
- **`inv:fork.no_secret_policy_widening`**: Agent forks inheriting secrets reject any widening of egress or mount policy.
- **`inv:gui.loopback_private_ipc_and_presets`**: `pi-wayland-guid` binds loopback-only behind authenticated ingress, keeps child compositor/stream IPC private, and restricts agent launches to configured presets.
- **`inv:apps.origin_and_token_isolation`**: `igouss.apps` enforces strict `postMessage` origin checks and keeps server-side service tokens out of browsers and agents.
- **`inv:cicd.fail_closed_attestation_and_idempotency`**: Attestations fail closed on claim-lattice upgrades, incomplete coverage, non-valid sources, fake replay claims, and idempotency payload conflicts, and never mark a run verified when coverage is incomplete or sources are non-valid.
- **Properties:**
  - **`prop:fork.atomic_rollback`** (`invariant`, covers `req:fork.clone_preserves_source, req:fork.reject_invalid_requests, inv:fork.source_immutable, inv:fork.no_secret_policy_widening`): Failed or rejected forks leave zero orphaned disks, tokens, or entities.
  - **`prop:gui.session_core_bounds`** (`invariant`, covers `req:gui.headless_stream_and_presets, req:gui.clamp_viewport_bounds, inv:gui.loopback_private_ipc_and_presets`): Pure core `GuiSession` stays transport-agnostic, clamps viewport dimensions, and blocks arbitrary agent commands.
  - **`prop:apps.fault_isolation`** (`invariant`, covers `req:apps.auto_register_services, req:apps.trusted_postmessage_bus, inv:apps.origin_and_token_isolation`): `igouss.apps` rejects untrusted origins and malformed manifests without breaking healthy services.
  - **`prop:cicd.change_review_determinism`** (`invariant`, covers `req:cicd.run_attestation_ledger, req:cicd.change_id_review_join, inv:cicd.fail_closed_attestation_and_idempotency`): Recording matching retries is idempotent, conflicting payload retries reject cleanly, and Change-ID review summaries produce identical ordering regardless of input order.

## 4. Vertical Slices

| Slice | Phase | Repo | Goal | Covers | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`slice:community-plugins`** | `PH1` | `devbox-nix` | Package & enable unmodified community plugins alongside existing plugins in built-in Pi Roam | `req:shell.builtin_composition, req:shell.unmodified_community_plugins, req:shell.reuse_multihost_terminals` | `planned` |
| **`slice:fork-rpc`** | `PH2` | `pi-roam-gondolin` | Pure fork planner, `Sandbox.fork` RPC, disk/secret cloning, offline twin tests | `req:fork.clone_preserves_source, req:fork.reject_invalid_requests, inv:fork.source_immutable, inv:fork.no_secret_policy_widening, prop:fork.atomic_rollback` | `planned` |
| **`slice:fork-launcher-ui`** | `PH2` | `pi-roam-gondolin` | Fork launcher UI on built-in Pi Roam pickers/pages | `req:fork.launcher_choices, req:fork.bind_existing_sandbox, req:fork.create_new_sandbox, req:fork.clone_preserves_source` | `planned` |
| **`slice:apps-bridge`** | `PH3` | `pi-roam-apps` | Generic zero-dep TS bridge for `/.well-known/pi-service.json` and `postMessage` bus | `req:apps.auto_register_services, req:apps.trusted_postmessage_bus, inv:apps.origin_and_token_isolation, prop:apps.fault_isolation` | `planned` |
| **`slice:wayland-daemon`** | `PH3` | `pi-wayland-gui` | PH3 spike (settle `adr:rust-wayland-daemon-over-tailscale`) → pure Rust `pi-wayland-guid` (host + sandbox modes) | `req:gui.self_register_manifest, req:gui.headless_stream_and_presets, req:gui.clamp_viewport_bounds, req:gui.send_screenshot_to_agent, req:gui.sandbox_software_mode, inv:gui.loopback_private_ipc_and_presets, prop:gui.session_core_bounds` | `planned` |
| **`slice:wayland-packaging`** | `PH3` | `devbox-nix` | Package `igouss.apps` + `pi-wayland-guid` service/ingress + optional sandbox guest binary | `req:gui.self_register_manifest, req:gui.headless_stream_and_presets, req:gui.sandbox_software_mode, req:apps.auto_register_services` | `planned` |
| **`slice:journal`** | `PH4` | `pi-journal` | Standalone polyglot Journal service via `igouss.apps` | `req:apps.auto_register_services, req:apps.trusted_postmessage_bus` | `backlog` |
| **`slice:web-ide`** | `PH4` | `pi-web-ide` | Standalone Web IDE service via `igouss.apps` | `req:apps.auto_register_services` | `backlog` |
| **`slice:cicd`** | `PH4` | `pi-cicd` | Standalone CI/CD & Change-ID review service via `igouss.apps` | `req:apps.auto_register_services, req:apps.trusted_postmessage_bus, req:cicd.run_attestation_ledger, req:cicd.change_id_review_join, inv:cicd.fail_closed_attestation_and_idempotency, prop:cicd.change_review_determinism` | `backlog` |

## 5. ADRs, Open Questions & Non-Goals

- **ADRs:** [`adr:avoid-regex-use-proper-parsers`](../docs/adr/avoid-regex-use-proper-parsers.md) · [`adr:builtin-pi-roam-and-polyglot-uis`](../docs/adr/builtin-pi-roam-and-polyglot-uis.md) · [`adr:builtin-pi-roam-shell`](../docs/adr/builtin-pi-roam-shell.md) · [`adr:code-is-single-source-of-truth`](../docs/adr/code-is-single-source-of-truth.md) · [`adr:per-language-layout-and-gates`](../docs/adr/per-language-layout-and-gates.md) · [`adr:pi-roam-things-and-vault-storage`](../docs/adr/pi-roam-things-and-vault-storage.md) · [`adr:polyglot-services-and-thin-ts-adapters`](../docs/adr/polyglot-services-and-thin-ts-adapters.md) · [`adr:rust-wayland-daemon-over-tailscale`](../docs/adr/rust-wayland-daemon-over-tailscale.md) *(Proposed)* · [`adr:separate-repos-per-component`](../docs/adr/separate-repos-per-component.md) · [`adr:specs-and-adrs-are-falsifiable-assumptions`](../docs/adr/specs-and-adrs-are-falsifiable-assumptions.md) · [`adr:test-behavior-via-small-public-api`](../docs/adr/test-behavior-via-small-public-api.md) · [`adr:unmodified-community-plugins`](../docs/adr/unmodified-community-plugins.md)
- **Open Questions:** `q:web-ide-backend` (`PH4`): Web IDE backend (`openvscode-server` vs. `code-server` vs. Zed remote). `q:cicd-scope` (`PH4`): CI/CD scope (GitHub Actions vs. local Nix + GHA).
- **Non-Goals:** Custom React shell (`adr:builtin-pi-roam-shell`); per-service TS wrapper repos (`adr:polyglot-services-and-thin-ts-adapters`); forking Pi Roam or community plugins; cross-component Unix sockets; multi-user GUI sharing or V1 audio; custom DB/auth outside Pi Roam + Tailscale.
