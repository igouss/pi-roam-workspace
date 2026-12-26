# Architecture — Personal Workspace

High-level architectural intent, polyglot boundaries, and Pi Roam integration (`D10`).

## 1. Design Philosophy

Compose the workspace from **unmodified Pi Roam, unmodified community plugins, and standalone polyglot services**—no Pi Roam fork, no custom React workbench (`D1`, `D8`), and no single-language lock-in (`D2`):

1. **Built-in shell & trust fabric (`D4`, `D8`):** Use Pi Roam's native coding/home UI, `Places`, `Things`, `Secrets`, `pi-env`, and `CodeMode` directly.
2. **Polyglot services via one generic bridge (`D1`, `D2`):** One reusable TS bridge (`igouss/pi-roam-apps`) discovers standalone services through a manifest (`GET /.well-known/pi-service.json`) and mediates a shared browser-to-agent `postMessage` bus, so new services need zero TS code.
3. **Standard multi-host & sandbox transport (`D2`, `D7`):** Standalone services speak HTTP/WS (or WebTransport/WebRTC) over Tailscale Serve (`svc:*`) or sandbox ingress; private local IPC stays internal to a daemon.
4. **Zero custom cross-repo contracts (`D5`, `D6`):** Community plugins and first-party repos assemble declaratively in `igouss/devbox-nix`.

## 2. Architecture Decision Records

- [`D1`](docs/adr/D1-builtin-pi-roam-and-polyglot-uis.md) *(Accepted)* — Built-in Pi Roam chrome & framework-free polyglot UIs
- [`D2`](docs/adr/D2-polyglot-services-and-thin-ts-adapters.md) *(Accepted)* — Polyglot services + single generic TS bridge (`igouss.apps`)
- [`D3`](docs/adr/D3-per-language-layout-and-gates.md) *(Accepted)* — Per-language repo layout
- [`D4`](docs/adr/D4-pi-roam-things-and-vault-storage.md) *(Accepted)* — Pi Roam storage for plugins, service-owned state for daemons
- [`D5`](docs/adr/D5-unmodified-community-plugins.md) *(Accepted)* — Unmodified community plugins inside built-in Pi Roam
- [`D6`](docs/adr/D6-separate-repos-per-component.md) *(Accepted)* — Independent repos per component
- [`D7`](docs/adr/D7-rust-wayland-daemon-over-tailscale.md) *(Proposed)* — Rust Wayland host & sandbox daemon over HTTP/WS
- [`D8`](docs/adr/D8-builtin-pi-roam-shell.md) *(Accepted)* — Built-in Pi Roam shell instead of a custom `WorkspaceApp`
- [`D9`](docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md) *(Accepted)* — Falsifiable assumptions; refactor cleanly, no compat shims
- [`D10`](docs/adr/D10-code-is-single-source-of-truth.md) *(Accepted)* — Code is the single source of truth
- [`D11`](docs/adr/D11-avoid-regex-use-proper-parsers.md) *(Accepted)* — Avoid regexes; use proper parsers and string primitives
- [`D12`](docs/adr/D12-test-behavior-via-small-public-api.md) *(Accepted)* — Small public APIs; test behavior only
