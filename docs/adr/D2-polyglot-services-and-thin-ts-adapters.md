# D2: Polyglot Services + Single Generic TS Bridge (`igouss.apps`)

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Pi Roam loads plugin facets in TypeScript (`@earendil-works/chord`), but workspace services span OS supervision, streaming, and standalone tools that belong in Rust or other languages—and writing a separate TS wrapper repo per service creates avoidable boilerplate.

## Decision

Implement each component in the best language for its job, bridged into Pi Roam by **one reusable zero-dep TS plugin (`igouss/pi-roam-apps`)**:
1. **Polyglot services (Rust `profiles/RUST.md`, Gleam, Roc, Zig, native binaries):** Serve their own framework-free web UI, JSON API, and a `GET /.well-known/pi-service.json` manifest (`title`, `icon`, `url`, optional `SessionParts` side-pane flag, JSON-Schema HTTP tools) over **HTTP/WS (or WebTransport/WebRTC)** via **Tailscale Serve (`svc:<name>`)** (host/remote) or **`pi-env` / Gondolin ingress** (in-sandbox).
2. **One generic TS bridge (`igouss.apps`, ~120 LOC, zero runtime deps):** Reads configured service URLs from `devbox-nix`, fetches `/.well-known/pi-service.json`, auto-registers `HomeParts` tiles, `CodingRailSections` links, `SessionParts` iframes, and RBAC-checked `CodeMode` tools (authenticated via server-side `LoadCredential`/`Secrets` tokens), and handles one universal 4-field `postMessage` envelope (`{ source, kind, summary, payload }`) for "Send to Agent" actions.
3. **Dedicated TS plugins only when Pi/SDK internals require them:** `igouss.gondolin`, `igouss.relay`, `igouss.accounts`, `igouss.rexweb`, and optional `.wasm` modules via Chord's built-in `.wasm` loader.

## Revisit When

- A polyglot service needs deep in-process Pi Roam `Things` hooks or custom React token overrides that `/.well-known/pi-service.json` + `postMessage` cannot express—give that single component a dedicated thin TS plugin.

## Trade-offs

| Dimension | Single Generic Bridge (`igouss.apps`) + Polyglot Services (Chosen) | Per-Service TS Adapter Repos | All-TypeScript Chord Plugins |
| :--- | :--- | :--- | :--- |
| Adding a new Rust/Gleam/Roc app | Zero TS files, ~8 lines of Nix | New TS plugin repo per app | Forced into Node/TS + React |
| Reload & multi-host resilience | Services survive `pi-roam apply` and run across tailnet/VMs | Same daemon benefit, more TS glue | Subprocesses tied to Node reloads |
| "Send to Agent" integration | One shared 4-field `postMessage` bus | Duplicated per adapter | Tight React coupling |
