# Independent Repositories Per Component With Zero Cross-Repo Contract Staging

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Each workspace component has its own language, runtime, and release cadence (`pi-roam-gondolin`, `pi-roam-tailscale-auth`, `devbox-nix`, and future polyglot services such as `pi-roam-apps` and `pi-wayland-gui`). Using Pi Roam's built-in `pi.coding` and `Home` (`adr:builtin-pi-roam-shell`) eliminates the need for a shared custom workspace contract package.

## Decision

Keep each first-party component in its own repository under `igouss/`:
1. **Zero custom cross-repo contract package:** Every thin Pi Roam plugin depends *only* on `@earendil-works/pi-roam` (using built-in `HomeParts`, `CodingRailSections`, `SessionParts`, `LocationPicker`, and `CodeMode`).
2. **Independent toolchains:** Each repo uses the best language/tooling for its job (Rust, TypeScript, etc.) and communicates over standard HTTP/WS (Tailscale `svc:*` or `pi-env`).
3. **Declarative assembly in `devbox-nix`:** `igouss/devbox-nix` pins all plugin repos, native daemon binaries, systemd units, and Tailscale `devbox.ingress.services` declaratively.

## Revisit When

- A future custom shell (`adr:builtin-pi-roam-shell`) introduces shared cross-plugin registries requiring a dedicated contract package.

## Trade-offs

| Dimension | Independent Repos + Built-In Pi Roam Contracts (Chosen) | Shared Custom Workspace Contract Package | Single Multi-Language Monorepo |
| :--- | :--- | :--- | :--- |
| Cross-repo coupling | Zero (every plugin depends only on `@earendil-works/pi-roam`) | Contract staging & CI sync across repos | Mixed toolchains & lockfiles |
| Polyglot isolation | Clean per-component Rust/TS builds | Same, plus TS contract dep everywhere | Shared CI/build complexity |
