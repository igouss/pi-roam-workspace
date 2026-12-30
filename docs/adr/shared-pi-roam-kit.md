# Domain-Agnostic Shared Kit for First-Party Pi Roam Plugins

- **Status:** Proposed
- **Date:** 2026-12-29
- **Context:** First-party Pi Roam plugins share substantial non-domain plumbing: contract and form helpers, Biome fitness presets, server config/HTTP/async/WASM/relay wiring, worker machine environment helpers, native Elanor UI hooks and components, and plugin staging/page test harnesses. Copying these helpers across repositories causes drift and repeats bug fixes, while bundling plugin-specific domain types into a shared package would couple independent repositories (`adr:separate-repos-per-component`).

## Decision

Extract stable, domain-agnostic Pi Roam plugin foundations into a single dedicated repository, `igouss/pi-roam-kit` (`@igouss/pi-roam-kit`), with the following constraints:

- **Explicit subpath exports, zero barrel files:** Consumers import only the surface they need (contract, form, server, worker, web, testing, browser-safe testing, and Biome presets).
- **Zero third-party runtime dependencies:** Rely strictly on Node standard APIs, peer `@earendil-works/pi-roam`, and optional peer React/Elanor packages.
- **Committed built output:** Commit compiled `dist/` artifacts (verified in CI) so consumers can install pinned tags cleanly under `npm ci --ignore-scripts`.
- **Browser/server isolation:** Keep browser-safe helpers (such as page assertions and web components) free of Node built-in or server imports so esbuild page-test bundles never pull server modules.
- **Declarative Nix packaging:** Pin and materialize the kit alongside plugins in `devbox-nix`, dereferencing it into plugin `node_modules/@igouss/pi-roam-kit` to satisfy Chord containment checks.

## Boundaries

- **Included:** Reusable technical primitives that carry zero product semantics and have multiple plugin consumers or enforce fleet-wide tooling conventions.
- **Excluded:** Plugin-specific `Thing` contracts, cross-plugin domain protocols, WASM domain logic, and runtime secrets or storage schemas. Plugins continue to expose and evolve their domain contracts independently per `adr:separate-repos-per-component`.

## Revisit When

- A plugin needs a breaking major version of the kit and the fleet cannot migrate together, or distinct runtime/release cadences justify splitting UI/Biome presets from server/testing helpers.

## Trade-offs

| Dimension | Domain-Agnostic Shared Kit (Proposed) | Copy-Pasted Helpers Per Plugin | Shared Domain Contract Package |
| :--- | :--- | :--- | :--- |
| Maintenance & drift | Single fix propagates by bumping one pinned tag | Bugs and lint rules drift across repos | Tight coupling across unrelated domains |
| Plugin independence | Zero cross-plugin domain coupling | Zero cross-repo coupling | Forces synchronized domain releases |
| Packaging complexity | Adds one zero-dep input materialized by Nix | No extra input | Heavy cross-repo staging |
