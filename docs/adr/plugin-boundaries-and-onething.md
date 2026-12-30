# One Plugin Owns One Thing, Typed Chord Boundaries & `OneThing` Resolution

- **Status:** Proposed
- **Date:** 2026-12-30
- **Context:** As first-party plugins compose on top of each other (e.g. secrets, webhooks, external service integrations, and automated review workflows), duplicating HTTP clients, secret lookups, or ad-hoc workspace scans across consumer plugins creates tight coupling, inconsistent auth handling, and avoidable trust-boundary leakage.

## Decision

Follow Pi Roam's native plugin ownership and Chord boundary model across all first-party workspace plugins:

1. **One plugin owns one thing:** Each external integration or capability is owned by a single plugin. Only the owning plugin performs external HTTP/protocol I/O and resolves its credentials from server-only secret storage.
2. **Every cross-plugin and cross-process boundary is a typed Chord contract:**
   - Server-to-server integration between plugins uses exported server-local `.local(...)` contracts (e.g. `./contract.server`) rather than duplicated clients or untyped JSON bridges.
   - Worker-to-server and web-to-server calls pass exclusively through schema-checked Thing methods guarded by declarative ticks; credentials and raw transport clients never cross into workers or browsers.
3. **Resolve seeded singletons via `OneThing`:** Server code locates singleton seeded Things through Pi Roam's built-in `OneThing` contract (`root.get(OneThing, { kind })`) instead of listing workspace rows or caching mutable IDs manually.
4. **Place-scoped overrides (`override: true`):** Plugins whose behavior varies per project seed a Global default Thing in Root and enable `override: true` so individual Project workspaces can override settings and host spawned agent sessions inside their own project context.

## Revisit When

- A standalone out-of-process daemon genuinely requires an external protocol boundary that cannot live behind a server-local Chord contract (`adr:polyglot-services-and-thin-ts-adapters`).
- Pi Roam introduces a newer first-class replacement for `OneThing` or place overrides.

## Trade-offs

| Dimension | Single Owner + Typed Chord Contracts (Chosen) | Duplicated Clients per Plugin | Shared Monolithic Plugin |
| :--- | :--- | :--- | :--- |
| Auth & secret isolation | Credentials stay inside one server facet | Every plugin touches secret store | Large blast radius |
| Schema & reload safety | Chord validates wire shapes & hot-reloads cleanly | Drift across duplicated HTTP helpers | Tightly coupled release cycle |
| Cross-plugin dependency | Consumers import owning plugin's `./contract.server` | Zero inter-plugin contract imports | Single repo/package |
