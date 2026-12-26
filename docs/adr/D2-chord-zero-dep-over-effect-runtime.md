# D2: Use Zero-Dependency Strict TypeScript + Chord instead of Effect 4.x inside Plugin Facets

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** `profiles/TYPESCRIPT.md` specifies Effect 4.2+ (`Effect.gen`, `Layer`, `Schema`). Pi Roam runs plugins directly from TypeScript source on Node 26 inside `@earendil-works/chord`, which already provides dependency injection (`FacetHost`, `self.get`), cancellation (`Ctx`), reactive derivations (`self.derive`), and wire validation (`@earendil-works/pi-schema`).

## Decision

Use zero-dependency strict TypeScript + Chord inside Pi Roam plugin facets (`igouss.workspace`, `igouss.gondolin`, `igouss.wayland-gui`), matching existing first-party plugins (`pi-roam-relay`, `pi-roam-accounts`, `pi-roam-rexweb`). Preserve Effect's semantics in `core/` via explicit discriminated-union `Result<T, E>` types and injected port interfaces. Any future out-of-process daemon (such as a V2 Wayland VA-API capture service) is outside Chord and should follow `igouss/architecture` (`profiles/RUST.md` or `profiles/TYPESCRIPT.md`) directly.

## Revisit When

- Server-side orchestration inside a plugin grows complex enough (multi-step retries, structured concurrency, resource scopes) that plain async TS + Chord `Ctx` becomes error-prone compared to Effect 4.x.
- A component splits out of Chord into a standalone daemon (e.g., V2 Wayland streamer), where Effect 4.x or Rust should be adopted immediately.

## Trade-offs

| Dimension | Plain Strict TS + Chord (Chosen) | Effect 4.x inside Chord Facets |
| :--- | :--- | :--- |
| Dependency & packaging complexity | Zero runtime deps; works with `devbox.simplePiPlugins` | Dual DI containers (`Layer` inside `FacetHost`) + npm bundling per plugin |
| Consistency with existing `igouss/pi-roam-*` plugins | 100% consistent | Introduces divergent plugin style |
| Typed error handling & purity | Enforced via `Result<T, E>`, strict `tsc`, and `scripts/check-architecture.mjs` | Native Effect error channel + `TestClock` |
| Hot-reload speed (`pi-roam apply`) | Instant native Node 26 TS loading | Heavier module graph per reload |
