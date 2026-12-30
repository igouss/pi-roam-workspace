# Agent Instructions — `igouss/pi-roam-workspace`

Read [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`spec/README.md`](spec/README.md) before changing architectural intent or invariants.

- **Infrastructure is invisible:** Treat workspace and plugin repositories as standalone, self-contained Pi Roam v1 packages. Never depend on or edit host infrastructure repos (NixOS, devbox, containers, proxies, or server paths) to develop or ship a plugin.
- **Single source of truth is code:** Discover plugin contracts from each repo's `plugin.json`/`package.json` and from `pi-roam plugin list --json` — never duplicate file layouts, command lists, or status tables in docs.
- **Built-in shell & cohesive TS UI ([`adr:builtin-pi-roam-shell`](docs/adr/builtin-pi-roam-shell.md)):** Build simple, cohesive frontends in TypeScript on top of Pi Roam's native UI — no Pi Roam fork, no custom shell replacement, and no iframe-embedded UIs.
- **Polyglot cores ([`adr:polyglot-services-and-thin-ts-adapters`](docs/adr/polyglot-services-and-thin-ts-adapters.md)):** Prefer polyglot domain logic compiled to WASM (or standalone HTTP/WS services when host isolation demands it). Ship prebuilt, path-remapped `wasm/` artifacts inside plugin repos so `pi-roam plugin install git:...` works on any host with zero compilers installed.
- **Native plugin loop:** Iterate live against a running Pi with `pi-roam plugin install ./ --yes` and `pi-roam apply`; roll out updates via git push + `pi-roam plugin update` (zero infrastructure rebuilds). After applying user-facing plugin UI changes, demonstrate the live Thing beside the conversation with `pi__things__workspace__open` ([`adr:live-plugin-demonstration-via-open`](docs/adr/live-plugin-demonstration-via-open.md)).
- **Plugin boundaries & `OneThing` ([`adr:plugin-boundaries-and-onething`](docs/adr/plugin-boundaries-and-onething.md)):** One plugin owns one domain, every cross-plugin boundary is a typed Chord contract, and seeded singletons resolve through `OneThing`.
- **Human judgment & ADRs:** Never mark an ADR `Status: Accepted` or settle an open `q:*` without explicit user approval. Refactor cleanly with zero compat shims.
