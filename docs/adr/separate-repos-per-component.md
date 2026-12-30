# Independent Repositories Per Component With Zero Cross-Repo Contract Staging

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Workspace components evolve with different languages, toolchains, and release cadences. Building directly on Pi Roam's built-in shell (`adr:builtin-pi-roam-shell`) eliminates the need for a custom shared workspace contract package.

## Decision

Keep each first-party component in its own independent repository:

- **Zero central workspace contract package:** Plugins never share a central cross-repo workspace contract package; they may optionally consume the domain-agnostic shared kit (`adr:shared-pi-roam-kit`) for reusable plumbing, lint presets, and test harnesses. When one plugin extends a capability-platform plugin (such as `igouss.github` building on `igouss.webhooks`), it uses Pi Roam's native plugin-to-plugin model: pinned npm dependency on the provider's facet-split `./contract*` exports plus `plugin.json` `"requires"` whenever it depends on the provider's running code.
- **Independent toolchains:** Each repo chooses the language and tooling that fits its role (Rust, WASM, TypeScript, Nix, etc.) and communicates across process/host boundaries over standard HTTP/WS (or WebTransport/WebRTC).
- **Declarative Nix assembly:** All active repositories, plugins, binaries, services, and ingress routes are pinned and wired declaratively in Nix—the flake configuration is the single source of truth for what is deployed.

## Revisit When

- A future custom shell or shared cross-plugin protocol introduces registries that cannot be expressed through Pi Roam's built-in contracts.

## Trade-offs

| Dimension | Independent Repos + Declarative Nix Assembly (Chosen) | Shared Custom Contract Package | Single Multi-Language Monorepo |
| :--- | :--- | :--- | :--- |
| Cross-repo coupling | Zero custom contract staging across repos | Contract versioning & CI sync overhead | Tightly coupled build graph |
| Polyglot isolation | Clean per-component Rust/WASM/TS toolchains | Extra TS contract dep everywhere | Mixed toolchains & lockfiles |
