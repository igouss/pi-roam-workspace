# Architecture — Personal Workspace

High-level architectural intent, polyglot boundaries, and Pi Roam integration. Concrete component inventories, plugin lists, and wiring live in the plugin repositories and Pi Roam's native plugin configuration—never duplicated here or coupled to host infrastructure.

## Design Philosophy

Compose the workspace from **unmodified Pi Roam, unmodified community plugins, cohesive TypeScript UIs, and polyglot cores/services**—no Pi Roam fork, no custom shell replacement, and no iframes ([`adr:builtin-pi-roam-shell`](docs/adr/builtin-pi-roam-shell.md)):

- **Built-in shell & cohesive TS UI ([`adr:builtin-pi-roam-shell`](docs/adr/builtin-pi-roam-shell.md), [`adr:pi-roam-things-and-vault-storage`](docs/adr/pi-roam-things-and-vault-storage.md), [`adr:live-plugin-demonstration-via-open`](docs/adr/live-plugin-demonstration-via-open.md), [`adr:native-error-presentation`](docs/adr/native-error-presentation.md)):** Build simple UIs directly in TypeScript on top of Pi Roam's native extension points (`CodingRailSections`, `thingPage`), `Things`, `Store`, `Secrets`, and native error/attention primitives (`ErrorLine`, `setRowFacts`, `status`, Inbox, `reportError`), demonstrate live plugin surfaces via `pi__things__workspace__open`, and consume community plugins unmodified.
- **Single-owner plugin boundaries ([`adr:plugin-boundaries-and-onething`](docs/adr/plugin-boundaries-and-onething.md), Proposed):** Each plugin owns one domain, crosses plugin/process boundaries exclusively via typed Chord contracts, resolves seeded singletons via `OneThing`, and scopes per-project behavior with `override: true`.
- **Polyglot cores, WASM-first ([`adr:polyglot-services-and-thin-ts-adapters`](docs/adr/polyglot-services-and-thin-ts-adapters.md), Proposed):** Implement heavy or domain-critical logic in the best language for the job—primarily targeting **WASM** inside Pi Roam's runtime, or standalone out-of-process services over standard HTTP/WS (or WebTransport/WebRTC) when OS/host isolation demands it. Introduce a shared generic TS bridge only when needed.
- **Independent components assembled declaratively ([`adr:separate-repos-per-component`](docs/adr/separate-repos-per-component.md)):** Keep components in independent repositories with zero custom cross-plugin domain contract packages, assembled declaratively in Nix.
- **Domain-agnostic shared kit ([`adr:shared-pi-roam-kit`](docs/adr/shared-pi-roam-kit.md)):** Share reusable, zero-dependency Pi Roam plugin plumbing, Biome presets, and test harnesses across first-party plugins without coupling plugin domain contracts.
- **Continuous architecture enforcement:** Source-level analysis and architecture checks are a continuous WIP as this greenfield workspace evolves alongside bleeding-edge frameworks.

## Architecture Decision Records

- [`adr:builtin-pi-roam-shell`](docs/adr/builtin-pi-roam-shell.md) *(Accepted)* — Built-in Pi Roam shell, unmodified community plugins, and cohesive TypeScript UI (no iframes)
- [`adr:live-plugin-demonstration-via-open`](docs/adr/live-plugin-demonstration-via-open.md) *(Proposed)* — Native Coding rail sections and live plugin demonstration via `pi__things__workspace__open`
- [`adr:native-error-presentation`](docs/adr/native-error-presentation.md) *(Proposed)* — Native Pi Roam error and attention presentation (`ErrorLine`, `setRowFacts`, `status`, Inbox, `reportError`)
- [`adr:pi-roam-things-and-vault-storage`](docs/adr/pi-roam-things-and-vault-storage.md) *(Accepted)* — Pi Roam storage for plugins, service-owned state for standalone daemons
- [`adr:plugin-boundaries-and-onething`](docs/adr/plugin-boundaries-and-onething.md) *(Proposed)* — One plugin owns one thing, typed Chord boundaries, and `OneThing` singleton resolution
- [`adr:polyglot-services-and-thin-ts-adapters`](docs/adr/polyglot-services-and-thin-ts-adapters.md) *(Proposed)* — WASM-first polyglot cores, standalone services when needed, and deferred generic TS bridge
- [`adr:separate-repos-per-component`](docs/adr/separate-repos-per-component.md) *(Accepted)* — Independent repos per component with declarative Nix assembly
- [`adr:shared-pi-roam-kit`](docs/adr/shared-pi-roam-kit.md) *(Accepted)* — Domain-agnostic shared kit for first-party Pi Roam plugins
