# D6: Separate GitHub Repositories with Unidirectional Zero-Dep Contract Sharing

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** The Personal Workspace spans distinct lifecycles and runtime dependencies: the zero-dep workspace shell (`pi-roam-workspace`), Gondolin micro-VM sandboxes (`pi-roam-gondolin` with `@earendil-works/gondolin`), Wayland GUI streaming (`pi-roam-wayland-gui` with compositor/VNC/noVNC assets), tailnet relay (`pi-roam-relay`), Rex multiplexer (`pi-roam-rexweb`), and future Web IDE / CI/CD plugins. Per Pi Roam's plugin model (`apps/roam/docs/plugins.md`), Pi Roam natively supports both separate repos and multi-plugin repos (Layouts C–E), and **bundles every non-host import as a frozen copy inside the importer**—so plugins share runtime identity across repos only through Chord registries, component tokens (`componentOf`), `namedContext`, and contracts imported via npm/staged contract packages (never concrete React implementations).

## Decision

Keep each first-party component in its own GitHub repository under `igouss/`, and enforce a **strictly unidirectional dependency graph**:
1. **`igouss.workspace` depends ONLY on `@earendil-works/pi-roam`** (zero runtime npm dependencies; stays compatible with `devbox.simplePiPlugins`). It **never** imports `igouss.gondolin`, `igouss.wayland-gui`, or any community plugin.
2. **`igouss.workspace` exports a tiny, data-and-token-only public contract** (`package.json` `exports`: `"./contract": "./contract.ts"`, `"./contract.web": "./contract.web.ts"`—holding only schemas, Chord registries, component tokens such as `SandboxLauncherToken`, and `namedContext`s; never `own*.ts`, never React `createContext`, never concrete UI).
3. **Downstream plugins contribute *inward*:**
   - `igouss.gondolin` registers `SandboxStartPicker` against `SandboxLauncherToken` (and/or Pi Roam's built-in `LocationPicker` token) via `componentOf(..., { replaces: true })`.
   - `igouss.wayland-gui`, `igouss.web-ide`, and `igouss.cicd` contribute surfaces/panes to `WorkspaceSurfaces` and `WorkspacePaneProviders`.
4. **Cross-repo contract wiring (CI + `devbox-nix`):** `igouss/pi-roam-workspace` is a **public** repository (zero personal secrets) so downstream private plugin repos (`pi-roam-gondolin`, `pi-roam-wayland-gui`, etc.) resolve `@igouss/pi-roam-workspace` cleanly in standalone GitHub Actions CI with zero credential plumbing, while `devbox-nix` stages its public contract files offline via `flake.lib.mkPiPluginContractSrc` and `simplePiPluginSubmodule.contractDeps`.

## Revisit When

- Cross-repo contract updates between `pi-roam-workspace`, `pi-roam-gondolin`, and `pi-roam-wayland-gui` create recurring CI/Nix synchronization drag that outweighs independent repo isolation—in which case consolidate tightly coupled plugins into a Chord Layout E multi-plugin repo.
- Downstream consumers need versioned semver npm releases of `@igouss/pi-roam-workspace` rather than git-pinned contract dependencies.

## Trade-offs

| Dimension | Separate Repos + Unidirectional Contract Package (Chosen) | Bidirectional Cross-Repo Component Imports | Single Multi-Plugin Monorepo (Chord Layout E) |
| :--- | :--- | :--- | :--- |
| Independent install & dependency isolation | Each plugin has its own release/dependency lifecycle; `pi-roam-workspace` stays zero-dep | Bundles stale UI copies across repos, breaks hot-reload (`pi-roam apply`), leaks native deps into shell | Shared lockfile & mixed CI runtimes across unrelated native/WASM/VM toolchains |
| Runtime identity & hot-reload safety | All cross-plugin wiring uses Chord tokens/registries/`namedContext` (100% reload-safe) | Plain `createContext` or concrete component imports break identity on reload | Same contract rules still apply across plugin facets |
| Cross-repo coordination | Requires staging `@igouss/pi-roam-workspace` contract exports in `devbox-nix` for downstream plugins | Circular release/build coupling | Atomic single-PR edits across all plugins |
