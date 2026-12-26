# Agent Instructions — `igouss/pi-roam-workspace`

Read this file, [`ARCHITECTURE.md`](ARCHITECTURE.md), and [`spec/README.md`](spec/README.md) completely before writing code.

## 1. Project Identity & Standards

- **Plugin ID:** `igouss.workspace` (standalone Pi Roam App `igouss.workspace.app` + workspace kind `igouss.workspace.place`).
- **Architecture Tier:** **Tier 0 → Tier 1** (`igouss/architecture`, Hill-Climb Under Guard). Functional Core / Imperative Shell with Decider state machines, narrow ports, and in-memory twins. Skip Tier 2 outbox/relay/saga ceremony.
- **Architecture Standard:** Read `~/igouss/architecture/{ARCHITECTURE,SPEC}.md` (or `~/.pi/agent/repos/architecture/`) and this repo's [`docs/adr/`](docs/adr/) (`D1`–`D7`) which document every deliberate Pi Roam host adaptation.
- **Pi Roam Host Invariants:** Every `igouss.*` plugin MUST satisfy `~/igouss/devbox-nix/modules/pi-plugins/framework.nix`:
  - `plugin.json`, `package.json`, `tsconfig.json`, `biome.json`, `lefthook.yml`, `.github/workflows/ci.yml`.
  - `tsconfig.json` extends `@earendil-works/pi-roam/tsconfig.plugin.json` with non-empty `include` containing `"*.ts"` and `"*.tsx"`.
  - Zero `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, zero `any`, zero skipped tests, zero bare Elanor compound tags (always `<Field.Root>`, `<Dialog.Root>`, `<Tabs.Root>`, `<Tooltip.Root>`, etc.).
  - UI plugins MUST ship `test/*.test.tsx` Chromium `componentPage` tests invoked by `npm test` and CI.

## 2. Read-Only Reference Sources (Never Guess APIs)

Before writing code against Pi Roam, Gondolin, or community plugins, inspect the real sources:

- **Mounted sibling repos (this workspace):**
  - `~/igouss/architecture` — Architecture & spec standard.
  - `~/igouss/devbox-nix` — Nix packaging, `modules/pi-plugins/framework.nix`, `modules/services/pi-roam.nix`.
  - `~/igouss/pi-roam-gondolin` — Gondolin sandbox plugin (Phase 1 target for `fork` + `SandboxStartPicker`).
  - `~/igouss/pi-roam-relay` & `~/igouss/pi-env-relay` — Self-hosted Tailscale `pi-env` relay machines.
  - `~/igouss/pi-roam-rexweb` — Reference first-party UI plugin (`biome.json`, `test/run-page-tests.ts`, `SessionParts`, `FileViewers`).
  - `~/igouss/pi-roam-accounts` & `~/igouss/pi-roam-tailscale-auth` — Reference auth/policy plugins.
- **Upstream Pi Roam & Gondolin (when synced or via `gh api`):**
  - `~/.pi/agent/repos/pi/apps/roam/` (or `earendil-works/pi` `apps/roam/{docs,plugins}/`).
  - `~/.pi/agent/repos/gondolin/` (or `earendil-works/gondolin`).
- **Community plugins integrated via ACLs (never forked):**
  - `mitsuhiko/pi-kanban-orchestrator` (`BoardKind`)
  - `rcarmo/pi-roam-plugins` (`plugins/editor`, `plugins/webterm`)
  - `T3-Venture-Labs-Limited/pi-roam-plugins` (`journal` / `superdao.journal`)

## 3. Architectural Guardrails

1. **Pure core under `core/`:** Every file in `core/*.ts` MUST be synchronous, deterministic, and hostless — zero `node:*` imports, zero `react`, zero `@earendil-works/*` runtime imports, zero `async`/`Promise`, zero `process`/`fetch`/`window`/`Date`/`Math.random`. Enforced mechanically by `node scripts/check-core-purity.mjs`.
2. **ACL isolation:** Core `igouss.workspace` MUST NEVER import internal files of `rcarmo.editor`, `superdao.journal`, `mitsuhiko/pi-kanban-orchestrator`, or `igouss.wayland-gui`. Communicate exclusively through Pi Roam contracts (`<HostedView>`, thing kinds, `FileViewers`, `pi.environments.machine`) and `igouss.workspace`'s public registries (`WorkspaceSurfaces`, `WorkspacePaneProviders`, `WorkspaceStatusItems`, `WorkspaceLauncherActions`).
3. **Traceability:** Annotate every unit/integration/page test with `/** covers: WSP-NNN, INV-..., P... */`.
4. **Verify external claims first:** Before starting a phase `PH<N>`, verify every `[verify PH<N>]` note in `spec/` against live upstream code and record findings in the spec.
5. **Do not silently settle open questions:** Stop and ask before resolving any `Q*` item in [`spec/README.md`](spec/README.md) or introducing a new runtime npm dependency.

## 4. Working Loop & Commands

Work in the vertical slice order defined in [`spec/README.md`](spec/README.md#5-vertical-slices) (`S1` → `S12`):

- **Current starting point:** Slice **`S1`** (`Sandbox.fork` core & server in `~/igouss/pi-roam-gondolin`, specified in [`spec/sandbox-fork-launcher.md`](spec/sandbox-fork-launcher.md)), followed by `S2` (`SandboxStartPicker`), then `S3` (scaffolding `igouss.workspace` plugin files in this repo and switching `.github/workflows/ci.yml` to run `npm run check`, `test:server`, and `test:page`).
- **Commands in this repo:**
  - `just check` — runs core purity check (plus `npm run check` once `package.json` is added in `S3`).
  - `just gate` — runs `just check` + full test suite once `S3` lands.
  - `node scripts/check-core-purity.mjs` — enforces F1.1/F2.9 purity on `core/`.
