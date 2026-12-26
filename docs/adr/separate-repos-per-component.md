# Independent Repositories Per Component With Zero Cross-Repo Contract Staging

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Each workspace component has its own language, runtime, and release cadence (`pi-roam-gondolin`, `pi-roam-rexweb`, `pi-roam-wayland-gui`, `pi-roam-relay`, `pi-roam-accounts`, future polyglot services). Using Pi Roam's built-in `pi.coding` and `Home` (`adr:builtin-pi-roam-shell`) eliminates the need for a shared custom workspace contract package.

## Decision

Keep each first-party component in its own repository under `igouss/`:
1. **Zero custom cross-repo contract package:** Every thin Pi Roam adapter depends *only* on `@earendil-works/pi-roam` (using built-in `HomeParts`, `CodingRailSections`, `SessionParts`, `LocationPicker`, and `CodeMode`).
2. **Independent toolchains:** Each repo uses the best language/tooling for its job (Rust `profiles/RUST.md`, TS, Gleam, Roc, etc.) and communicates over standard HTTP/WS (Tailscale `svc:*` or `pi-env`).
3. **Declarative assembly in `devbox-nix`:** `igouss/devbox-nix` pins all plugin repos, native daemon binaries, systemd units, and Tailscale `devbox.ingress.services` declaratively.

## Revisit When

- A future custom shell (`adr:builtin-pi-roam-shell`) introduces shared cross-plugin registries requiring a public zero-dep contract package staged via `devbox-nix` `contractDeps`.

## Trade-offs

| Dimension | Independent Repos + Built-In Pi Roam Contracts (Chosen) | Shared Custom Workspace Contract Package | Single Multi-Language Monorepo |
| :--- | :--- | :--- | :--- |
| Cross-repo coupling | Zero (every plugin depends only on `@earendil-works/pi-roam`) | Contract staging & CI sync across repos | Mixed toolchains & lockfiles |
| Polyglot isolation | Clean per-component Rust/TS/Gleam builds | Same, plus TS contract dep everywhere | Shared CI/build complexity |
