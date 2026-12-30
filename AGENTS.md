# Agent Instructions — `igouss/pi-roam-workspace`

Read [`ARCHITECTURE.md`](ARCHITECTURE.md), [`spec/README.md`](spec/README.md), and `~/igouss/architecture/{ARCHITECTURE,SPEC}.md` before making changes.

## Reference Sources (Never Guess APIs)

- **Infrastructure is invisible:** Treat workspace and plugin repositories as standalone, self-contained Pi Roam v1 packages. Never depend on or edit host infrastructure repos (NixOS, devbox, containers, proxies, or server paths) to develop or ship a plugin.
- **Single source of truth is code:** Discover active plugin contracts directly from their own repositories (`plugin.json`, `package.json`, `exports`) and from a running Pi (`pi-roam plugin list --json`) rather than expecting docs to enumerate them.
- **Upstream:** Inspect local upstream clones under `~/.pi/agent/repos/` or query upstream repos via `gh api` before assuming Pi Roam, Gondolin, or community plugin APIs.

## Working Rules

- **Built-in shell & cohesive TS UI ([`adr:builtin-pi-roam-shell`](docs/adr/builtin-pi-roam-shell.md)):** Build simple, cohesive frontends in TypeScript on top of Pi Roam's native UI—no Pi Roam fork, no custom shell replacement, and no iframe-embedded UIs.
- **Polyglot cores ([`adr:polyglot-services-and-thin-ts-adapters`](docs/adr/polyglot-services-and-thin-ts-adapters.md)):** Prefer polyglot compute/domain logic compiled to WASM (or standalone HTTP/WS services when out-of-process execution is needed), keeping the UI in TypeScript. Ship prebuilt, path-remapped `wasm/` artifacts in plugin repos so `pi-roam plugin install git:...` works on any host with zero compilers installed.
- **Native plugin dev loop:** Verify locally with `npm run check`, `npm test`, and `arch-check .`; iterate live against a running Pi with `pi-roam plugin install ./ --yes` and `pi-roam apply`; ship via git push + `pi-roam plugin update` (zero infrastructure rebuilds).
- **Docs hygiene & human judgment:** Never mark an ADR `Status: Accepted` or settle an open `q:*` without explicit user approval. Keep docs high-level—never repeat inventories, configs, or details discoverable from code—refactor cleanly with zero compat shims, and verify `[verify PH<N>]` against upstream before starting `PH<N>`.
