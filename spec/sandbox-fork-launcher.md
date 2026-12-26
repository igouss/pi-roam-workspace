# Phase 1 Spec — Sandbox Forking & Inline Start Launcher (`igouss/pi-roam-gondolin`)

Target repo: `~/igouss/pi-roam-gondolin` (`igouss.gondolin`) · Slices: `S1`, `S2`

---

## 1. Goal

Enable starting any AI session inside a Gondolin sandbox with an inline 3-mode choice — **Existing sandbox**, **New sandbox**, or **Fork of existing sandbox** (from a stopped disk, explicit stop-and-checkpoint of a live VM, or a named `.qcow2` checkpoint) — without leaving the new-session screen, without silently killing live sessions, and without exposing or escalating vault secrets.

---

## 2. Slice `S1` — Pure Fork Planner & Server `Sandbox.fork`

### 2.1 Pure Core (`core/fork-plan.ts`)
Keep 100% pure, synchronous, and hostless (zero `@earendil-works/*` or Node imports):

```ts
export type ForkPoint =
  | { readonly kind: "current"; readonly allowStopRunning: boolean }
  | { readonly kind: "checkpoint"; readonly name: string };

export type CallerKind = "person" | "worker";

export type ForkPlanInput = {
  readonly callerKind: CallerKind;
  readonly sourcePhase: "stopped" | "starting" | "running";
  readonly sourceSettings: PureSandboxSettings;
  readonly sourceCheckpoints: readonly { readonly name: string; readonly imageBuildId: string }[];
  readonly point: ForkPoint;
  readonly targetName: string;
  readonly copySecrets: boolean;
  readonly settingsPatch?: Partial<Omit<PureSandboxSettings, "secrets">>;
};

export type ForkPlanRejection =
  | { readonly kind: "invalid-name"; readonly name: string }
  | { readonly kind: "checkpoint-not-found"; readonly name: string }
  | { readonly kind: "source-running-requires-confirmation" }
  | { readonly kind: "agent-secret-policy-violation"; readonly fields: readonly string[] }
  | { readonly kind: "invalid-settings"; readonly reason: string };
```

- `planFork(input: ForkPlanInput): Result<ForkPlan, ForkPlanRejection>` enforces:
  1. Valid target name and normalized settings patch.
  2. If `point.kind === "checkpoint"`, checkpoint must exist in `sourceCheckpoints`.
  3. If `point.kind === "current"` and `sourcePhase !== "stopped"` and `!point.allowStopRunning`, reject `source-running-requires-confirmation` (never silently kill a live VM's active AI sessions/terminals!).
  4. **Agent secret-inheritance guard (`INV-FORK-2`):** If `callerKind === "worker"` and `copySecrets === true`, reject `agent-secret-policy-violation` whenever `settingsPatch` modifies `allowedHosts`, `allowedInternalHosts`, `tcpMaps`, `sshEgress`, or `mounts` (preventing fork-and-widen secret exfiltration). Agents may either fork with `copySecrets: true` and unchanged security boundaries, or fork with `copySecrets: false` and modified boundaries.
  5. Secret metadata (names & host allow-lists) is preserved only when `copySecrets === true`; raw secret values never enter `core/`.

### 2.2 Server Contract & Implementation (`contract.ts`, `sandbox.ts`, `sandboxes.ts`, `runtime.ts`)

1. **Contract addition (`Sandbox.methods.fork` directly on the `Sandbox` thing kind):**
   - Placing `fork` directly as a method on `Sandbox` (`source.fork(...)`) makes the source sandbox the method's receiver `thing`, automatically enforcing Pi Roam's thing-level RBAC (`edit` tick for people, `manage` tick for agents — never `inspect`!).
   - Input: `{ targetWorkspace: WorkspaceId, name: string, point: ForkPoint, copySecrets?: boolean, settingsPatch?: ... }`
   - Output: `{ sandbox: SandboxId, name: string, imageBuildId: string }`
   - **Authorization checks (all three required before any side effect):**
     1. Thing-level `edit` (person) or `manage` (agent) tick on `source` (`thing`).
     2. `make` permission for `Sandbox` in `targetWorkspace` (verified via Pi Roam `Things.make` as `caller`).
     3. `assertUsesThisDevice(caller, targetWorkspace, ctx)`.
   - Expose in Code Mode (`igouss__gondolin__sandbox` `fork`) gated by the exact same RBAC and `INV-FORK-2` agent secret policy.

2. **Disk Cloning (`DiskCloner` port implemented in `sandboxes.ts`):**
   - **From `Checkpoint(name)` (zero downtime even while `source` is running):**
     - Verify `checkpoints/<name>.qcow2` exists under `source`.
     - Clone into a **staging directory** (`mode: 0o700`) via `copyFile(src, dst, fs.constants.COPYFILE_FICLONE)` with automatic async fallback to `copyFile(src, dst)` when the host filesystem (e.g. ext4) does not support reflinks. `[verify PH1]` benchmark reflink vs. non-reflink copy latency on target NixOS filesystem and record whether QCOW2 backing-file CoW is warranted behind `DiskCloner` later.
     - Write `disk.meta.json` with `{ imageBuildId: checkpoint.imageBuildId, imagePath: resolvedImagePath }`.
   - **From `Current` (stopped):**
     - If `source` is stopped and `<source>/disk.qcow2` exists: CoW-clone `<source>/disk.qcow2` + `disk.meta.json` into the staging directory (zero VM boot).
     - If `source` has never booted (no `disk.qcow2` yet): skip disk copy; target lazily initializes from `settings.image` on first start.
   - **From `Current` (running, only when `allowStopRunning: true`):**
     - Verified in `sandboxes.ts:287`: `vm.checkpoint()` moves root disk and closes the VM, ending active channels. Serialize against the running VM, flush guest (`flushGuest(vm)`), checkpoint cleanly, copy to both `source`'s active `disk.qcow2` and the target staging dir, and let `source` reconnect cleanly on next channel open. Never invoke this path without explicit `allowStopRunning: true`.

3. **Atomic Commit & Server-Side Vault Secret Cloning (`sandbox.ts`):**
   - **Stage before commit (`P4`):** Stage and validate the cloned disk directory *before* committing the target `Sandbox` thing so no half-baked sandbox is ever visible or bootable in the UI.
   - Rename staged disk directory to the allocated target sandbox ID and clone vault tokens server-side (`Secrets.get({ thing: source, token })` → `Secrets.put({ thing: target, value })`) when `copySecrets === true`.
   - **Rollback guarantee (`INV-FORK-1`, `P4`):** If any step throws, remove every created target vault token, delete the staging/target disk directory, and clean up the target thing before rethrowing.

4. **Tests (`test/fork.test.ts`):**
   - Pure unit tests for `planFork` (stopped current, running current with/without `allowStopRunning`, valid/missing checkpoint, invalid name, `INV-FORK-2` agent secret-policy rejections).
   - Server integration tests using in-memory `DiskCloner` + `SecretCloner` twins verifying:
     - Successful fork from stopped disk, running VM (`allowStopRunning: true`), and named checkpoint.
     - Source disk/settings/tokens remain completely unmodified (`INV-FORK-1`).
     - Partial failure rollback deletes staged/target disk folders and created vault tokens (`covers: WSP-024, INV-FORK-1, P4`).
     - Unauthorized callers (missing `Use` on `ThisDevice`, `inspect`-only agent, or agent widening `allowedHosts` with `copySecrets: true`) are rejected (`covers: WSP-024, INV-FORK-2`).

---

## 3. Slice `S2` — `SandboxStartPicker` UI (`sandbox-start-picker.tsx`)

### 3.1 Unidirectional Registration (`D6` — Never Imported Directly by `igouss.workspace`)
Instead of `igouss.workspace` importing a concrete React component from `pi-roam-gondolin` (which violates Pi Roam's bundling & reload model and breaks `INV-WSP-3`), `igouss.gondolin` registers `SandboxStartPicker` **inward** against `SandboxLauncherToken` exported by `@igouss/pi-roam-workspace/contract.web` via `componentOf(SandboxLauncherToken, SandboxStartPicker, { replaces: true })`:

```ts
// Defined in @igouss/pi-roam-workspace/contract.web (token only, zero implementation)
export type SandboxLaunchResult = {
  readonly machine: MachineId;
  readonly folder: string;
};

export type SandboxLauncherProps = {
  readonly workspace: WorkspaceId;
  readonly defaultFolder?: string;
  readonly disabled?: boolean;
  readonly onResolved: (target: SandboxLaunchResult) => void;
};
```

When `igouss.gondolin` is disabled, `igouss.workspace`'s default implementation of `SandboxLauncherToken` falls back cleanly to Pi Roam's built-in `LocationPicker`.

### 3.2 Three-Mode UX (Elanor Compound Components Only)
Use `<SegmentedControl.Root>` (never bare `<SegmentedControl>`) with three modes:

1. **Existing**
   - Lists `igouss.gondolin.sandbox` things reachable in `workspace` via `useThings` + live `vm` phase badge (`stopped` / `starting` / `running`), image tag, and configured mounts.
   - Folder input defaulting to `/workspace` (or the first writable mount guest path).
2. **New**
   - Compact quick-create form (sandbox name, image defaulting to `DEFAULT_IMAGE_SELECTOR`, preset mount toggles + collapsible "Advanced settings" reusing `SandboxFields`).
   - On submit: creates the new `Sandbox` thing, waits for commit, and calls `onResolved({ machine: newSandboxId, folder })`.
3. **Fork**
   - Source sandbox dropdown (populated from existing sandboxes, showing live phase badge).
   - Fork point radio/select: saved checkpoints from the source sandbox's `checkpoints` derivation (default when source is running, zero downtime!) or **Current state** (shows an explicit `<Notice.Root>` warning + confirmation checkbox setting `allowStopRunning: true` whenever the source sandbox is currently running).
   - Target name input (auto-suggested as `<source-name>-fork-1`, editable) + `Copy vault secrets` switch (default on for humans).
   - On submit: calls `source.fork(...)`, shows inline progress/errors (never loses user's drafted prompt), and calls `onResolved({ machine: forkedSandboxId, folder })`.

### 3.3 Chromium Page Tests (`test/sandbox-start-picker.test.tsx`)
- Renders all three modes (`Existing`, `New`, `Fork`) inside `componentPage` with zero console/React errors (`covers: WSP-020`).
- Verifies `Existing` selection emits `{ machine, folder }` without invoking `make` or `fork` (`covers: WSP-021`).
- Verifies `New` validates required name and emits created sandbox ID (`covers: WSP-022`).
- Verifies `Fork` displays source checkpoints, requires explicit confirmation when forking `Current` on a running sandbox, submits `{ targetWorkspace, point, name, copySecrets }`, and displays typed rejection errors cleanly (`covers: WSP-023, WSP-024`).
