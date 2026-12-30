# Independent Repositories Per Component With Zero Cross-Repo Contract Staging

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Workspace components evolve with different languages, toolchains, and release cadences. Building directly on Pi Roam's built-in shell (`adr:builtin-pi-roam-shell`) eliminates the need for a custom shared workspace contract package.

## Decision

Keep each first-party component in its own independent repository:

1. **Zero custom cross-plugin domain contract package:** Pi Roam plugins maintain zero custom cross-plugin domain contract staging; they may optionally consume the domain-agnostic shared kit (`adr:shared-pi-roam-kit`, Proposed) for reusable plumbing, lint presets, and test harnesses.
2. **Independent toolchains:** Each repo chooses the language and tooling that fits its role (Rust, WASM, TypeScript, Nix, etc.) and communicates across process/host boundaries over standard HTTP/WS (or WebTransport/WebRTC).
3. **Declarative Nix assembly:** All active repositories, plugins, binaries, services, and ingress routes are pinned and wired declaratively in Nix—the flake configuration is the single source of truth for what is deployed.

## Revisit When

- A future custom shell or shared cross-plugin protocol introduces registries that cannot be expressed through Pi Roam's built-in contracts.

## Trade-offs

| Dimension | Independent Repos + Declarative Nix Assembly (Chosen) | Shared Custom Contract Package | Single Multi-Language Monorepo |
| :--- | :--- | :--- | :--- |
| Cross-repo coupling | Zero custom contract staging across repos | Contract versioning & CI sync overhead | Tightly coupled build graph |
| Polyglot isolation | Clean per-component Rust/WASM/TS toolchains | Extra TS contract dep everywhere | Mixed toolchains & lockfiles |
