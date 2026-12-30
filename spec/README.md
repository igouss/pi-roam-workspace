# Personal Workspace — Product Spec

Tier: 0 → 1 · Built-in Pi Roam UI + polyglot cores (WASM-first, standalone services when needed) + self-contained Pi Roam plugin sources.

## Purpose

Unify AI coding in sandboxes, workspace tooling, and multi-host execution on top of Pi Roam's native UI without forking Pi Roam, building a custom shell, or fragmenting the UI with iframes (`adr:builtin-pi-roam-shell`, `adr:polyglot-services-and-thin-ts-adapters`). Concrete lists of active plugins and repos are discovered from the component repositories and Pi Roam's native `plugin-sources`, not duplicated here or coupled to host infrastructure.

## Requirements

### Built-In Shell & Composition
- **`req:shell.builtin_composition`** All workspace workflows compose on Pi Roam's built-in UI with zero custom shell replacement, zero iframe-embedded UIs, and zero cross-repo contract staging (`adr:builtin-pi-roam-shell`, `adr:separate-repos-per-component`).
- **`req:shell.unmodified_community_plugins`** Enabled community plugins run unmodified via Pi Roam's native `plugin-sources` alongside first-party plugins and boot cleanly together in live smoke checks.
- **`req:shell.reuse_multihost_terminals`** Multi-host terminal workflows reuse existing Pi Roam and host terminal capabilities without duplicating terminal UI.

### AI in Sandboxes (details: [`sandbox-fork-launcher.md`](sandbox-fork-launcher.md))
- **`req:fork.launcher_choices`** Starting an AI session offers Existing, New, and Fork sandbox choices through built-in Pi Roam pickers, degrading cleanly when the sandbox plugin is disabled.
- **`req:fork.bind_existing_sandbox`** Selecting an existing sandbox binds the session directly without creating a new sandbox.
- **`req:fork.create_new_sandbox`** Creating a new sandbox provisions a sandbox entity in the active place and binds the session.
- **`req:fork.clone_preserves_source`** Forking clones the source disk (stopped disk, named checkpoint, or explicitly confirmed live checkpoint), copies settings and permitted secrets server-side, and leaves `source` untouched.
- **`req:fork.reject_invalid_requests`** Invalid or unauthorized fork requests (including agent egress/mount widening with inherited secrets) reject with typed errors and leave disk, secrets, and state unchanged.

## Invariants & Properties

- **`inv:fork.source_immutable`**: Forking never mutates `source`, never stops a running VM without explicit confirmation, and never exposes raw secrets.
- **`inv:fork.no_secret_policy_widening`**: Agent forks inheriting secrets reject any widening of egress or mount policy.
- **Properties:**
  - **`prop:fork.atomic_rollback`** (`invariant`, covers `req:fork.clone_preserves_source, req:fork.reject_invalid_requests, inv:fork.source_immutable, inv:fork.no_secret_policy_widening`): Failed or rejected forks leave zero orphaned disks, tokens, or entities.

## Vertical Slices

| Slice | Scope | Goal | Covers |
| :--- | :--- | :--- | :--- |
| **`slice:community-plugins`** | Plugin sources | Install & enable unmodified community plugins alongside first-party plugins in built-in Pi Roam | `req:shell.builtin_composition, req:shell.unmodified_community_plugins, req:shell.reuse_multihost_terminals` |
| **`slice:fork-rpc`** | Sandbox plugin | Pure fork planner, `Sandbox.fork` RPC, disk/secret cloning, offline twin tests | `req:fork.clone_preserves_source, req:fork.reject_invalid_requests, inv:fork.source_immutable, inv:fork.no_secret_policy_widening, prop:fork.atomic_rollback` |
| **`slice:fork-launcher-ui`** | Sandbox plugin | Fork launcher UI on built-in Pi Roam pickers/pages | `req:fork.launcher_choices, req:fork.bind_existing_sandbox, req:fork.create_new_sandbox, req:fork.clone_preserves_source` |

## Future / TODO, ADRs, Open Questions & Non-Goals

- **TODO (deferred — no architecture decisions yet):**
  - Native Linux Wayland GUI streaming (host and/or sandbox).
  - Generic reusable TypeScript bridge for standalone services (build only when multiple standalone services justify it).
- **ADRs:** [`adr:builtin-pi-roam-shell`](../docs/adr/builtin-pi-roam-shell.md) · [`adr:live-plugin-demonstration-via-open`](../docs/adr/live-plugin-demonstration-via-open.md) *(Proposed)* · [`adr:native-error-presentation`](../docs/adr/native-error-presentation.md) *(Proposed)* · [`adr:pi-roam-things-and-vault-storage`](../docs/adr/pi-roam-things-and-vault-storage.md) · [`adr:plugin-boundaries-and-onething`](../docs/adr/plugin-boundaries-and-onething.md) *(Proposed)* · [`adr:polyglot-services-and-thin-ts-adapters`](../docs/adr/polyglot-services-and-thin-ts-adapters.md) *(Proposed)* · [`adr:separate-repos-per-component`](../docs/adr/separate-repos-per-component.md) · [`adr:shared-pi-roam-kit`](../docs/adr/shared-pi-roam-kit.md)
- **Open Questions:**
  - `q:rexweb-integration`: How `rexweb` should integrate with Pi Roam (no architecture decision yet).
  - `q:bridge-name`: Final name for the deferred generic TS service bridge when needed.
  - `q:web-ide-backend`: Web IDE backend (`openvscode-server` vs. `code-server` vs. Zed remote).
  - `q:cicd-scope`: CI/CD scope (GitHub Actions vs. local Nix + GHA).
- **Non-Goals:** Custom shell replacement or Pi Roam fork (`adr:builtin-pi-roam-shell`); iframe-embedded UIs; forking/patching community plugins; cross-component Unix sockets; custom DB/auth outside Pi Roam + Tailscale.
