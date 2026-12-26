# Phase 2 Spec — Sandbox Forking & Start Launcher (`igouss/pi-roam-gondolin`)

Repo: `~/igouss/pi-roam-gondolin` (`igouss.gondolin`) · Slices: `S2`, `S3`

## 1. Slice `S2` — Fork Planner & `Sandbox.fork` RPC

- **Pure core:** Validate target name, settings patch, and fork point (stopped disk, named checkpoint, or explicitly confirmed live checkpoint). Reject agent forks that inherit secrets while widening egress or mount policy (`INV-FORK-2`).
- **Server contract:** Enforce RBAC and device-use checks before side effects; expose the same validated operation in Code Mode.
- **Atomic clone & rollback:** Stage disk clones (CoW when supported; `[verify PH2]` benchmark on NixOS FS) before committing the target sandbox entity, copy permitted secrets server-side, and roll back staged disk, tokens, and state on any failure (`INV-FORK-1`, `P1`).

## 2. Slice `S3` — Fork Launcher UI

- Integrate directly with Pi Roam's built-in session/sandbox pickers with zero external contract dependency (`D6`, `D8`).
- Support **Existing**, **New**, and **Fork** flows (checkpoint selection, explicit confirmation before live-stopping a running VM, secret-copy toggle, and typed error feedback covering `WSP-020`–`WSP-024`).
