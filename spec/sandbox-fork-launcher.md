# Phase 1 Spec — Sandbox Forking & Inline Start Launcher (`igouss/pi-roam-gondolin`)

Target repo: `~/igouss/pi-roam-gondolin` (`igouss.gondolin`) · Slices: `S1`, `S2`

---

## 1. Goal

Enable starting any AI session inside a Gondolin sandbox with an inline 3-mode choice — **Existing sandbox**, **New sandbox**, or **Fork of existing sandbox** (from live/current disk or a named `.qcow2` checkpoint) — without leaving the new-session screen and without exposing vault secrets.

---

## 2. Slice `S1` — Pure Fork Planner & Server `Sandbox.fork`

### 2.1 Pure Core (`core/fork-plan.ts`)
Keep pure, synchronous, hostless:

```ts
export type ForkPoint =
  | { readonly kind: "current" }
  | { readonly kind: "checkpoint"; readonly name: CheckpointName };

export type ForkPlanInput = {
  readonly sourceId: SandboxId;
  readonly sourceSettings: SandboxSettings;
  readonly sourceCheckpoints: readonly CheckpointInfo[];
  readonly point: ForkPoint;
  readonly targetName: string;
  readonly settingsPatch?: Partial<Omit<SandboxSettings, "secrets">>;
};

export type ForkPlanRejection =
  | { readonly kind: "invalid-name"; readonly name: string }
  | { readonly kind: "checkpoint-not-found"; readonly name: string }
  | { readonly kind: "invalid-settings"; readonly reason: string };
```

- `planFork(input: ForkPlanInput): Result<ForkPlan, ForkPlanRejection>` validates name, checkpoint presence (when `point.kind === "checkpoint"`), and merges `settingsPatch` through `normalSettings`.
- Secret names & host allow-lists are preserved from `sourceSettings.secrets` by default (never passed as raw secret values).

### 2.2 Server Contract & Implementation (`contract.ts`, `sandbox.ts`, `sandboxes.ts`, `runtime.ts`)

1. **Contract addition (`Sandbox` kind or workspace-level `GondolinForkService`):**
   - Method `fork` (admin/editor with `Use` on `ThisDevice`):
     - Input: `{ workspace: WorkspaceId, source: SandboxId, name: string, point: ForkPoint, settingsPatch?: ... }`
     - Output: `{ sandbox: SandboxId, name: string, imageBuildId: string }`
   - Expose as a Code Mode agent tool (`igouss__gondolin__sandbox` `fork`) gated by the same `assertUsesThisDevice` check so orchestrators/subagents can also fork sandboxes safely.
2. **Disk Cloning (`Sandboxes.cloneDisk` in `sandboxes.ts`):**
   - **From `Checkpoint(name)`:**
     - Verify `checkpoints/<name>.qcow2` exists under `source`.
     - Create target sandbox folder (`mode: 0o700`) and copy `checkpoints/<name>.qcow2` → `<target>/disk.qcow2` using `copyFile(src, dst, fs.constants.COPYFILE_FICLONE)` with automatic fallback to `copyFile(src, dst)` when filesystem does not support reflinks.
     - Write `<target>/disk.meta.json` with `{ imageBuildId: checkpoint.imageBuildId, imagePath: resolvedImagePath }`.
   - **From `Current`:**
     - If `source` is stopped and `<source>/disk.qcow2` exists: CoW-clone `<source>/disk.qcow2` + `disk.meta.json` directly (fast, zero VM boot!).
     - If `source` is running: serialize against running VM via clean guest sync (`flushGuest(vm)` + brief atomic checkpoint or safe quiesced copy) — `[verify PH1]` confirm in `@earendil-works/gondolin` whether `vm.checkpoint()` always closes the VM (current `saveCheckpoint` comments at `sandboxes.ts:287` note `vm.checkpoint(cpPath)` moves root disk and closes VM). If `vm.checkpoint()` closes the VM, cleanly stop/checkpoint/copy to both source and target, then reconnect source on next channel open (identical to `saveCheckpoint`), and document the brief disconnect in the UI.
     - If `source` has never booted (no `disk.qcow2` yet): skip disk copy; target lazily initializes from the same `settings.image` on first start.
3. **Server-Side Vault Secret Cloning (`sandbox.ts`):**
   - Read source secret token mappings from `store.tokens.get(source, ctx)`.
   - For each `{ name, token }`, read raw bytes inside server context from `Secrets.get({ thing: source, token })` and write a fresh vault entry `Secrets.put({ thing: target, value })` scoped to `target`.
   - **Rollback guarantee (`INV-FORK-1`, `P4`):** If any step (thing creation, secret cloning, disk cloning, store write) throws, remove every created target vault token, delete the target disk directory, and clean up the target thing before rethrowing.
4. **Tests (`test/fork.test.ts`):**
   - Pure unit tests for `planFork` (valid current/checkpoint fork, missing checkpoint, invalid name, settings patch normalization).
   - Server integration tests using in-memory `DiskCloner` + `SecretCloner` twins verifying:
     - Successful fork from stopped disk, running VM, and named checkpoint.
     - Source disk/settings/tokens remain completely unmodified.
     - Partial failure rollback deletes created vault tokens and target folder (`covers: WSP-024, INV-FORK-1, P4`).
     - Unauthorized callers (missing `Use` on `ThisDevice`) are rejected (`Forbidden`).

---

## 3. Slice `S2` — `SandboxStartPicker` UI (`sandbox-start-picker.tsx`)

### 3.1 Public Export (`contract.web.ts` / `web.tsx`)
Export a reusable, swappable React/Elanor component (`SandboxStartPicker`) that `igouss.workspace` mounts directly on its `ai` New Session screen (and optionally registers as a composer/start helper in `pi.coding`):

```ts
export type SandboxLaunchResult = {
  readonly machine: MachineId;
  readonly folder: string;
};

export type SandboxStartPickerProps = {
  readonly workspace: WorkspaceId;
  readonly defaultFolder?: string;
  readonly disabled?: boolean;
  readonly onResolved: (target: SandboxLaunchResult) => void;
};
```

### 3.2 Three-Mode UX (Elanor Compound Components Only)
Use `<SegmentedControl.Root>` (never bare `<SegmentedControl>`) with three modes:

1. **Existing**
   - Lists `igouss.gondolin.sandbox` things reachable in `workspace` via `useThings` + live `vm` phase badge (`stopped` / `starting` / `running`), image tag, and configured mounts.
   - Folder input defaulting to `/workspace` (or the first writable mount guest path).
2. **New**
   - Compact quick-create form (sandbox name, image defaulting to `DEFAULT_IMAGE_SELECTOR`, preset mount toggles + collapsible "Advanced settings" reusing `SandboxFields`).
   - On submit: creates the new `Sandbox` thing, waits for commit, and calls `onResolved({ machine: newSandboxId, folder })`.
3. **Fork**
   - Source sandbox dropdown (populated from existing sandboxes).
   - Fork point radio/select: **Current state** or any saved checkpoint from the source sandbox's `checkpoints` derivation (showing timestamp & size).
   - Target name input (auto-suggested as `<source-name>-fork-1`, editable) + optional mount override toggle.
   - On submit: calls `Sandbox.fork`, shows inline progress/errors (never loses user's drafted prompt), and calls `onResolved({ machine: forkedSandboxId, folder })`.

### 3.3 Chromium Page Tests (`test/sandbox-start-picker.test.tsx`)
- Renders all three modes (`Existing`, `New`, `Fork`) inside `componentPage` with zero console/React errors (`covers: WSP-020`).
- Verifies `Existing` selection emits `{ machine, folder }` without invoking `make` or `fork` (`covers: WSP-021`).
- Verifies `New` validates required name and emits created sandbox ID (`covers: WSP-022`).
- Verifies `Fork` displays source checkpoints, submits `{ source, point, name }`, and displays typed rejection errors cleanly (`covers: WSP-023, WSP-024`).
