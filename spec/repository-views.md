# Repository Views & Projections — `pi-roam-workspace` Integration Spec

Tier: 2 · Language(s): Rust (WASM core in `elephants-rs`) · TypeScript (`pi-roam-elephants`, `pi-roam-gondolin`) · Nix (`devbox-nix`)

Slices: `slice:elephants-core`, `slice:gondolin-layered-mount`, `slice:pi-roam-elephants-spike`, `slice:devbox-elephants-assembly`

---

## Purpose & Glossary

- **Problem:** Agents running inside `pi-roam-workspace` Gondolin sandboxes share the same host `git` / `jj` repositories, yet different agent roles need mechanically distinct projections (e.g., hiding holdout evaluation datasets and host `.git`/`.jj` stores from an implementation agent, isolating write boundaries, and verifying candidate edits against hidden tests without duplicating repositories on disk).
- **Success:** A workspace owner defines concrete roles as declarative `ViewProfile` manifests in `pi-roam-workspace`; launching or forking a Gondolin sandbox applies a zero-copy filtered and layered mount backed by the live host working tree plus a tiny per-sandbox copy-on-write upperdir; an ephemeral Evaluator sandbox mounts the candidate upperdir read-only over canonical code + hidden tests and returns only a sanitized verdict; verified deltas fold back cleanly onto a new host `jj` change (or `git` branch).
- **Terms:**
  - **`elephants-rs`** = Standalone role-agnostic Rust → WASM core repo owning path/overlay capability algebra, `MountPlan` compilation, fork attenuation, write-boundary checks, and the `alchemy-domain-test` reference model.
  - **`pi-roam-gondolin`** = Gondolin micro-VM plugin extended with a **generic** filtered + layered read-only + CoW upperdir VFS mount primitive (zero awareness of roles, `git`, or `jj`).
  - **`pi-roam-elephants`** = New thin native Pi Roam TypeScript plugin (`adr:builtin-pi-roam-shell`, `adr:polyglot-services-and-thin-ts-adapters`) embedding `elephants_wasm.wasm`, loading workspace role manifests, launching/forking projected sandboxes, orchestrating zero-copy hidden-test verification, and folding verified deltas into host `jj` / `git`.

---

## Clean Separation Architecture (`map:workspace-views`)

Preserves `adr:separate-repos-per-component` (zero custom cross-repo TypeScript contract package), `adr:builtin-pi-roam-shell` (native Pi Roam UI, zero iframes), and `adr:polyglot-services-and-thin-ts-adapters` (WASM-first pure core, no extra daemon):

- **`elephants-rs` (independent Rust → WASM repo):**
  - Pure, role-agnostic domain core (`elephants-core`), `alchemy-domain-test` reference model (`elephants-model`), and canonical JSON-IR WASM boundary (`elephants-wasm`, exports `elephants_alloc`, `elephants_dealloc`, `elephants_dispatch`, `elephants_last_len`).
  - Compiles workspace profiles into generic `MountPlan` JSON and enforces all visibility, fork-attenuation, write-boundary, and verdict-redaction invariants.
- **`pi-roam-gondolin` (generic sandbox & mount engine — verified against `badlogic/pi-roam-gondolin`):**
  - Verified upstream seam: `contract.ts` (`Mount`, `SandboxSettings`), `settings.ts` (`checkedMounts`, `GUEST_TMPFS`), and `sandboxes.ts` (`vfs: { mounts: vfsMounts }` composing `@earendil-works/gondolin`'s `RealFSProvider` / `ReadonlyProvider`).
  - `[verify]` Confirm any fork-specific `ShadowProvider` / `Sandbox.fork` additions in `igouss/pi-roam-gondolin` before coding `slice:gondolin-layered-mount`.
  - Extends `Mount` / `vfsMounts` with a generic **layered & filtered VFS provider** (wrapping `RealFSProvider` / `ShadowProvider`):
    - Ordered read-only lower layers (`lower_layers`) read directly from host paths with zero base duplication.
    - Per-sandbox writable CoW `upperdir` storing only created/modified files and delete whiteouts.
    - Path rules enforced at VFS syscall time (`hide` → `ENOENT` + omitted from `readdir`, `ro` → `EROFS`, `rw` → routed to `upperdir`, canonicalizing paths and blocking symlink escapes).
  - Enforces generic mount non-widening inside `Sandbox.fork` right beside `inv:fork.no_secret_policy_widening`.
  - Exposes a read-only delta listing (`created`, `modified`, `deleted` relative paths + upperdir host reference) for callers.
- **`pi-roam-elephants` (new thin Pi Roam TS plugin repo):**
  - Embeds `elephants_wasm.wasm` in-process and stores session/verification state using Pi Roam's native `Things` / `Store` (`adr:pi-roam-things-and-vault-storage`).
  - Integrates with Pi Roam's native sandbox launcher (`slice:fork-launcher-ui`) to select target repo(s) and workspace-defined role profiles, previewing effective `Hidden` / `RO` / `RW` scope before launch.
  - Orchestrates the **zero-copy Evaluator loop**: stacks `[Host Base + Holdout Overlay]` + `[Candidate Upperdir (RO)]` + `[Ephemeral Scratch (RW)]`, runs the configured verification command, records the redacted raw log for `Owner`/`Verifier`, and exposes only `SanitizedVerdictView` (`passed`, `failed_handles`) to the candidate agent.
  - Performs host-side **fold-back** after `elephants_wasm.wasm` approves `FoldBackSession`: presents the native Pi Roam diff review and applies the upperdir mutations cleanly onto a new host `jj` change (or `git` branch when not colocated with `jj`).
- **`devbox-nix` (declarative assembly):**
  - Pins `elephants-rs` (compiled `elephants_wasm.wasm`), `pi-roam-elephants`, and updated `pi-roam-gondolin` declaratively (`spec/devbox-integration.md`).

---

## Workspace-Defined Roles (Data in `pi-roam-workspace`, Never Hardcoded in `elephants-rs`)

| Workspace Profile (`label`) | `ReadWrite` | `ReadOnly` | `Hidden` | `seal_vcs` | `can_verify` | `PromotionGate` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`coder`** | Assigned component source & public tests | Component specs, ADRs, sibling public contracts | Holdout test sets, eval datasets, `.git`, `.jj` | `true` | `false` | `RequiresVerification("evaluator")` |
| **`architect`** | `pi-roam-workspace` (`spec/**`, `docs/adr/**`) | Sibling component `ARCHITECTURE.md`, `spec/**`, `docs/adr/**` | Holdout datasets, `.git`, `.jj` *(when hiding sibling internals)* | `true` *(if any hidden)* | `false` | `None` |
| **`qa-breaker`** | Holdout test suite (in-tree hidden subtree *or* private overlay repo) | Specs, public APIs/artifacts (optionally source `RO`) | *(Optional)* internal implementation if enforcing black-box tests | `true` *(if any hidden)* | `false` | `None` |
| **`evaluator`** | Ephemeral scratch only | Canonical repo + holdout overlay + stacked candidate `upperdir` | None (isolated ephemeral verifier) | `false` | `true` | `None` *(never folded back)* |

---

## Requirements & Integration Behaviors

- **`req:ws-views.workspace_defined_roles`** Workspace profiles are loaded declaratively from workspace defaults in `pi-roam-workspace` (overridable per repo via `.elephants.toml`) without code changes to `elephants-rs` or `pi-roam-gondolin`.
- **`req:ws-views.zero_copy_mount`** Launching a projected sandbox on a host repository creates zero copies of untouched base files or hidden datasets; disk usage scales strictly with the CoW upperdir delta (plus isolated build scratch at `/scratch`).
- **`req:ws-views.mechanical_hiding`** Inside a sandbox whose `MountPlan` hides a path (including `.git` and `.jj`), `ls`, `stat`, `open`, `rg`, symlink probes, and `..` traversals receive `ENOENT` and observe zero change in directory listings or counts when hidden files change on the host.
- **`req:ws-views.fork_attenuation`** Calling `Sandbox.fork` (`slice:fork-rpc`) rejects any mount policy patch that widens visibility, upgrades `ro` → `rw`, adds unauthorized lower layers/overlays, or weakens `PromotionGate`.
- **`req:ws-views.zero_copy_eval_stack`** Triggering verification on a candidate session launches an ephemeral Evaluator sandbox stacking the candidate's CoW upperdir read-only over the canonical repo + holdout suite without mutating the host `git`/`jj` repo, and returns only a sanitized verdict to the candidate agent.
- **`req:ws-views.clean_vcs_foldback`** Folding back a verified session applies only upperdir creations, modifications, and whiteout deletions onto a new host `jj` change (or `git` branch) after re-checking `inv:view.write_boundary` and `inv:foldback.fresh_passing_eval`.

---

## Invariants & Properties

- **`inv:ws-views.no_host_mutation_before_foldback`** Neither candidate sessions nor Evaluator runs ever write to the canonical host repository directory; all guest writes stay inside per-sandbox CoW upperdirs or ephemeral scratch.
- **`inv:ws-views.no_visibility_widening`** Enforced jointly by `elephants-rs` (`inv:view.no_visibility_widening`) and `pi-roam-gondolin`'s `Sandbox.fork` guard (`inv:fork.no_secret_policy_widening`).
- **`inv:ws-views.non_interference_hidden`** Modifying or growing hidden host datasets produces zero observable difference in directory listings, file counts, or metadata inside restricted guest sandboxes.
- **`prop:ws-views.disk_proportional_to_delta`** (`invariant`, covers `req:ws-views.zero_copy_mount`): Total projection storage allocated for a running sandbox is bounded by its CoW upperdir delta size rather than repository or dataset size.
- **`prop:ws-views.conformance_to_elephants_model`** (`model`, covers `req:ws-views.*`): The live `pi-roam-elephants` + `pi-roam-gondolin` integration passes the `elephants-rs` `Story` suite via `WireApp` differential conformance.

---

## Slices

| Slice | Owner Repo | Goal | Covers | Verification | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`slice:elephants-core`** | `elephants-rs` | Pure role-agnostic Rust → WASM core + `alchemy-domain-test` model, `Story` suite, `Verify::lock`, and Node WASM parity suite | `elephants-rs` `req:*`, `inv:*`, `prop:*` | `cargo test --workspace` + `wasm_parity.mjs` | `done` |
| **`slice:gondolin-layered-mount`** | `pi-roam-gondolin` | Extend `contract.ts` (`Mount`), `settings.ts` (`checkedMounts`), and `sandboxes.ts` (`vfs.mounts`) with generic `hide`/`ro`/`rw` + stacked RO lowers + CoW upperdir + fork non-widening guard | `req:ws-views.zero_copy_mount`, `req:ws-views.mechanical_hiding`, `req:ws-views.fork_attenuation`, `inv:ws-views.no_host_mutation_before_foldback` | Gondolin VM isolation tests | `planned` |
| **`slice:pi-roam-elephants-spike`** | `pi-roam-elephants` | Thin native Pi Roam plugin embedding `elephants_wasm.wasm`, loading workspace role profiles, launching/forking views, running zero-copy Evaluator stack, and folding back to `jj`/`git` | `req:ws-views.workspace_defined_roles`, `req:ws-views.zero_copy_eval_stack`, `req:ws-views.clean_vcs_foldback`, `prop:ws-views.conformance_to_elephants_model` | Live spike E2E + `WireApp` conformance | `planned` |
| **`slice:devbox-elephants-assembly`** | `devbox-nix` | Pin `elephants-rs` WASM build, `pi-roam-elephants`, and updated `pi-roam-gondolin` declaratively | `spec/devbox-integration.md` | `nix flake check` + live smoke | `planned` |

---

## Decisions, Deferred TODOs & Non-Goals

- **ADRs referenced:** `adr:builtin-pi-roam-shell`, `adr:pi-roam-things-and-vault-storage`, `adr:polyglot-services-and-thin-ts-adapters`, `adr:separate-repos-per-component`.
- **Decided for spike:**
  - Clean Separation across `elephants-rs` (standalone core repo), `pi-roam-gondolin` (generic layered mount primitive), and `pi-roam-elephants` (thin Pi Roam workflow plugin), assembled in `devbox-nix`.
  - Live host working tree (`BaseMode::LiveWorkingTree`) as the spike's RO lower layer.
  - Roles defined purely as declarative data in `pi-roam-workspace` (overridable per repo via `.elephants.toml`), never hardcoded in `elephants-rs`.
  - Most-restrictive-wins path precedence (`Hidden` < `ReadOnly` < `ReadWrite`) with `ReadOnly` default for unmatched paths and `.git`/`.jj` auto-sealed whenever any path is `Hidden`.
  - Both in-tree `Hidden` holdouts and external private `OverlaySpec` mounts supported in `MountPlan` and exercised in E2E.
  - Fold-back creates a new `jj` change (or `git` branch when not colocated with `jj`) by default without clobbering the owner's live working tree.
  - Ephemeral build outputs (`CARGO_TARGET_DIR`, `node_modules`) mount at a separate scratch path (e.g., `/scratch`) outside CoW upperdirs (`prop:ws-views.disk_proportional_to_delta`).
- **Deferred TODOs (post-spike):**
  - **Pinned VCS tree lower layer (`BaseMode::PinnedVcsTree`)**: Pin lower RO layers to a `git` tree or `jj` revision so concurrent host edits cannot shift under a running sandbox.
  - **In-guest read-only `view_diff` / `view_status` tools**: Expose host-computed CoW upperdir diffs as a Pi Roam agent tool while keeping `.git` and `.jj` sealed inside the guest VM.
  - **Semantic / computed virtual views (`slice:views-semantic-transforms`)**: On-the-fly read-only AST signature projections for `architect` views across sibling repos, `req` projections, and coupled workspace manifest pruning.
  - **Interaction with `pi-roam-adversarial`**: Evaluate unifying `pi-roam-adversarial`'s builder/breaker path-boundary & git-diff enforcement on top of `elephants-rs` once the spike proves out.
- **Non-Goals:** Standalone host CLI or FUSE daemon; custom cross-repo TypeScript contract packages; iframe UIs; mutating canonical host repositories prior to owner-approved fold-back.
