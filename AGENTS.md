# Agent Instructions — `igouss/pi-roam-workspace`

Read this file, [`ARCHITECTURE.md`](ARCHITECTURE.md), and [`spec/README.md`](spec/README.md) completely before writing code.

## 1. Project Identity & Standards

- **Plugin ID:** `igouss.workspace` — a **standalone Pi Roam App** (`igouss.workspace.app`, `appView` with `extendIntoTitleBar: true`) operating on **any** standard Pi Roam Place (no proprietary `WorkspacePlace` kind, no custom split-pane engine — compose Pi Roam's native `PaneLayout` and `SessionFrame`, see [`D8`](docs/adr/D8-standalone-workspace-app-on-pi-roam-primitives.md)).
- **Architecture Tier:** **Tier 0 → Tier 1** (`igouss/architecture`, Hill-Climb Under Guard). Functional Core / Imperative Shell with synchronous Decider/resolver modules, narrow ports, and in-memory twins. Skip Tier 2 outbox/relay/saga ceremony.
- **Architecture Standard:** Read `~/igouss/architecture/{ARCHITECTURE,SPEC}.md` (or `~/.pi/agent/repos/architecture/`) and this repo's [`docs/adr/`](docs/adr/) (`D1`–`D9`) which document every Pi Roam host adaptation and design decision.
- **Pi Roam Host Invariants:** Every `igouss.*` plugin MUST satisfy `~/igouss/devbox-nix/modules/pi-plugins/framework.nix` and this repo's fitness suite (`scripts/check-architecture.mjs`):
  - `plugin.json`, `package.json`, `tsconfig.json`, `biome.json`, `lefthook.yml`, `.github/workflows/ci.yml`.
  - `tsconfig.json` extends `@earendil-works/pi-roam/tsconfig.plugin.json` with non-empty `include` containing `"*.ts"`, `"*.tsx"`, and `"core/*.ts"` whenever `core/` has TypeScript files.
  - Zero `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, zero `any`, zero skipped tests, zero bare Elanor compound tags (always `<Field.Root>`, `<Dialog.Root>`, `<Tabs.Root>`, `<SegmentedControl.Root>`, `<Tooltip.Root>`, etc.).
  - UI plugins MUST ship `test/*.test.tsx` Chromium `componentPage` tests invoked by `npm test` and CI.

## 2. Read-Only Reference Sources (Never Guess APIs)

Before writing code against Pi Roam, Gondolin, or community plugins, inspect the real sources:

- **Mounted sibling repos (this workspace):**
  - `~/igouss/architecture` — Architecture & spec standard.
  - `~/igouss/devbox-nix` — Nix packaging, `modules/pi-plugins/framework.nix`, `modules/services/pi-roam.nix`.
  - `~/igouss/pi-roam-gondolin` — Gondolin sandbox plugin (Phase 1 target for `Sandbox.fork` + `SandboxStartPicker`).
  - `~/igouss/pi-roam-relay` & `~/igouss/pi-env-relay` — Self-hosted Tailscale `pi-env` relay machines.
  - `~/igouss/pi-roam-rexweb` — Reference first-party UI plugin (`biome.json`, `test/run-page-tests.ts`, `SessionParts`, `FileViewers`).
  - `~/igouss/pi-roam-accounts` & `~/igouss/pi-roam-tailscale-auth` — Reference auth/policy plugins.
- **Upstream Pi Roam & Gondolin (when synced or via `gh api`):**
  - `~/.pi/agent/repos/pi/apps/roam/` (or `earendil-works/pi` `apps/roam/{docs,plugins}/`).
  - `~/.pi/agent/repos/gondolin/` (or `earendil-works/gondolin`).
- **Community plugins integrated unmodified via native Pi Roam contracts (`D5`):**
  - `mitsuhiko/pi-kanban-orchestrator` (`mitsuhiko.kanbanestrator`, `BoardKind` via `<HostedView>`)
  - `rcarmo/pi-roam-plugins` (`rcarmo.editor` via `FileViewers` & `SessionParts`; `rcarmo.webterm` via `SessionParts` inside `SessionFrame`)
  - `T3-Venture-Labs-Limited/pi-roam-plugins` (`superdao.journal`, `JournalKind` via `<HostedView>`)

## 3. Architectural Guardrails (Mechanically Enforced by `just check`)

0. **ADRs and specs are falsifiable assumptions — fix them, never work around them ([`D9`](docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md)):** Never build brittle shims, synthetic wrappers, or workarounds to satisfy a flawed ADR or spec. When real code, upstream Pi Roam, or runtime behavior contradicts an ADR or spec, **stop**, verify ground truth, update the spec/ADR (and its fitness checks if needed), and fix the root assumption cleanly.
1. **100% hostless pure core under `core/` (`ARCH-CORE-01`–`05`):** Every file in `core/**/*.ts` MUST be synchronous, deterministic, and completely hostless — zero `node:*` or bare Node builtin imports (`fs`, `path`, etc.), zero `react` or `@earendil-works/*` imports (runtime or type), zero `async`/`Promise`, zero ambient globals (`process`, `globalThis`, `fetch`, `window`, `document`, `Date`, `Math.random`, `console`, timers), and zero `@ts-ignore`/`any`.
2. **Unidirectional boundaries & zero cross-plugin UI imports (`ARCH-BOUNDARY-01`):** `igouss.workspace` MUST NEVER import `igouss.gondolin`, `igouss.wayland-gui`, `rcarmo.editor`, `rcarmo.webterm`, `superdao.journal`, `mitsuhiko.kanbanestrator`, or paths escaping the repository. Communicate exclusively through Pi Roam contracts (`<HostedView>`, `SessionFrame`, `PaneLayout`, `FileViewers`, `KeptTerminals`, `pi.environments.machine`) and `igouss.workspace`'s public zero-dep contract exports (`contract.ts`, `contract.web.ts`).
3. **Pi Roam contract discipline (`ARCH-BOUNDARY-02`–`04`):** Public `contract*.ts` files MUST NEVER call React `createContext` (always use `namedContext`), `contract.web.ts` MUST NEVER re-export `./contract.ts` or import `own*.ts`/`server*.ts`, host packages MUST NEVER appear in `package.json` `dependencies`, and `.tsx` files MUST NEVER render bare Elanor compound tags.
4. **Traceability & ADR governance (`ARCH-TEST-01`, `ARCH-DOC-01`–`02`):** Annotate every `test/*.test.ts(x)` with `/** covers: WSP-NNN, INV-..., P... */` referencing real IDs in `spec/README.md`. Every ADR must declare `## Revisit When` falsification triggers, and never mark an ADR `Accepted` while it still contains unresolved `[verify ...]` markers.
5. **Verify external claims first:** Before starting a phase `PH<N>`, verify every `[verify PH<N>]` note in `spec/` against live upstream code and record findings in the spec.
6. **Do not silently settle open questions:** Stop and ask before resolving any `Q*` item in [`spec/README.md`](spec/README.md) or introducing a new runtime npm dependency.

## 4. Working Loop & Commands

Work in the vertical slice order defined in [`spec/README.md`](spec/README.md#5-vertical-slices) (`S0` → `S12`):

- **Current starting point:** Slice **`S0`** (minimal zero-dep public contract scaffold in this repo — `plugin.json`, `package.json`, `tsconfig.json`, `plugin.ts`, `contract.ts`, `contract.web.ts` with `WorkspaceSurfaces` & `SandboxLauncherToken`), followed by `S1` (`Sandbox.fork` core & server in `~/igouss/pi-roam-gondolin`, specified in [`spec/sandbox-fork-launcher.md`](spec/sandbox-fork-launcher.md)), `S2` (`SandboxStartPicker` registered inward against `SandboxLauncherToken`), and `S3` (`WorkspaceApp` over `PaneLayout`).
- **Commands in this repo:**
  - `just check-list` — prints all mechanically enforced architecture fitness functions.
  - `just check` — runs all architecture fitness functions + verifies every negative fixture (`+ npm run check` once `package.json` is added in `S3`).
  - `just gate` — runs `just check` + full test suite once `S3` lands.
  - `node scripts/check-architecture.mjs` — runs the full mechanical architecture fitness suite directly.
