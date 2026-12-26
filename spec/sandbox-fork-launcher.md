# Phase 2 Spec — Sandbox Forking & Start Launcher (`igouss/pi-roam-gondolin`)

Repo: `~/igouss/pi-roam-gondolin` (`igouss.gondolin`) · Slices: `S2`, `S3`

## 1. Slice `S2` — Pure Fork Planner & `Sandbox.fork` Server RPC

- **Pure Core (`core/fork-plan.ts`, hostless/synchronous):**
  - `planFork(input): Result<ForkPlan, ForkPlanRejection>` validates target name, settings patch, and fork point (`Current { allowStopRunning }` vs. `Checkpoint { name }`).
  - Rejects `source-running-requires-confirmation` when forking a non-stopped VM's `Current` disk with `allowStopRunning !== true`.
  - **Agent secret-inheritance guard (`INV-FORK-2`):** Rejects `agent-secret-policy-violation` if `callerKind === "worker"` and `copySecrets === true` while patching `allowedHosts`, `allowedInternalHosts`, `tcpMaps`, `sshEgress`, or `mounts`.
- **Server Contract (`Sandbox.methods.fork` on `Sandbox` receiver):**
  - Enforces all three before side effects: `edit` (person) / `manage` (agent) tick on `source`, `make` on `targetWorkspace`, and `assertUsesThisDevice`. Exposed in Code Mode with identical RBAC + `INV-FORK-2`.
- **`DiskCloner` & Atomic Commit (`sandboxes.ts`, `sandbox.ts`):**
  - Clones checkpoint or stopped `disk.qcow2` into a `0o700` staging dir via `COPYFILE_FICLONE` (async fallback on non-reflink FS; `[verify PH2]` benchmark on NixOS FS). Live `Current` forks require `allowStopRunning: true` (`flushGuest` + `vm.checkpoint()`).
  - Stages and validates disk *before* committing the target `Sandbox` thing; copies vault tokens server-side (`Secrets.get` → `Secrets.put`) when `copySecrets: true`; rolls back staged/target disk, vault tokens, and thing on any failure (`INV-FORK-1`, `P1`).
- **Tests (`test/fork.test.ts`):** Pure `planFork` tests + offline `DiskCloner`/`SecretCloner` twin tests covering success, source immutability, failure rollback, and RBAC/`INV-FORK-2` rejections.

## 2. Slice `S3` — Fork Launcher UI

- Hooks directly into Pi Roam's built-in `LocationPicker` (`/v1/web/sessions`) and/or `Sandbox` thing page—zero external workspace contract dependency (`D6`, `D8`).
- Supports **Existing** (sandbox list + live phase badge + folder), **New** (name, default image, mounts), and **Fork** (source sandbox, checkpoint selector defaulting to checkpoint when running, explicit warning + confirmation checkbox for live `Current`, auto-suggested target name, `copySecrets` toggle).
- Chromium `test:page` covers all three modes, running-VM confirmation, and typed rejection display (`WSP-020`–`WSP-024`).
