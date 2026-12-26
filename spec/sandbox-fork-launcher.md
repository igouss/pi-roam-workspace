# Phase 2 Spec — Sandbox Forking & Start Launcher (`igouss/pi-roam-gondolin`)

Repo: `~/igouss/pi-roam-gondolin` (`igouss.gondolin`) · Slices: `slice:fork-rpc`, `slice:fork-launcher-ui`

## 1. `slice:fork-rpc` — Fork Planner & `Sandbox.fork` RPC

- **Pure core:** Validate target name, settings patch, and fork point (stopped disk, named checkpoint, or explicitly confirmed live checkpoint). Reject agent forks that inherit secrets while widening egress or mount policy (`inv:fork.no_secret_policy_widening`).
- **Server contract:** Enforce RBAC and device-use checks before side effects; expose the same validated operation in Code Mode.
- **Atomic clone & rollback:** Stage disk clones (CoW when supported; `[verify PH2]` benchmark on NixOS FS) before committing the target sandbox entity, copy permitted secrets server-side, and roll back staged disk, tokens, and state on any failure (`inv:fork.source_immutable`, `prop:fork.atomic_rollback`).

## 2. `slice:fork-launcher-ui` — Fork Launcher UI

- Integrate directly with Pi Roam's built-in session/sandbox pickers with zero external contract dependency (`adr:separate-repos-per-component`, `adr:builtin-pi-roam-shell`).
- Support **Existing**, **New**, and **Fork** flows (checkpoint selection, explicit confirmation before live-stopping a running VM, secret-copy toggle, and typed error feedback covering `req:fork.launcher_choices`, `req:fork.bind_existing_sandbox`, `req:fork.create_new_sandbox`, `req:fork.clone_preserves_source`, `req:fork.reject_invalid_requests`).
