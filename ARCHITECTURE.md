# Architecture — Personal Workspace

High-level architectural intent, polyglot boundaries, and Pi Roam integration (`adr:code-is-single-source-of-truth`).

## 1. Design Philosophy

Compose the workspace from **unmodified Pi Roam, unmodified community plugins, and standalone polyglot services**—no Pi Roam fork, no custom React workbench (`adr:builtin-pi-roam-and-polyglot-uis`, `adr:builtin-pi-roam-shell`), and no single-language lock-in (`adr:polyglot-services-and-thin-ts-adapters`):

1. **Built-in shell & trust fabric (`adr:pi-roam-things-and-vault-storage`, `adr:builtin-pi-roam-shell`):** Use Pi Roam's native coding/home UI, `Places`, `Things`, `Secrets`, `pi-env`, and `CodeMode` directly.
2. **Polyglot services via one generic bridge (`adr:builtin-pi-roam-and-polyglot-uis`, `adr:polyglot-services-and-thin-ts-adapters`):** One reusable TS bridge (`igouss/pi-roam-apps`) discovers standalone services through a manifest (`GET /.well-known/pi-service.json`) and mediates a shared browser-to-agent `postMessage` bus, so new services need zero TS code.
3. **Standard multi-host & sandbox transport (`adr:polyglot-services-and-thin-ts-adapters`, `adr:rust-wayland-daemon-over-tailscale`):** Standalone services speak HTTP/WS (or WebTransport/WebRTC) over Tailscale Serve (`svc:*`) or sandbox ingress; private local IPC stays internal to a daemon.
4. **Zero custom cross-repo contracts (`adr:unmodified-community-plugins`, `adr:separate-repos-per-component`):** Community plugins and first-party repos assemble declaratively in `igouss/devbox-nix`.

## 2. Architecture Decision Records

- [`adr:avoid-regex-use-proper-parsers`](docs/adr/avoid-regex-use-proper-parsers.md) *(Accepted)* — Avoid regexes; use proper parsers and string primitives
- [`adr:builtin-pi-roam-and-polyglot-uis`](docs/adr/builtin-pi-roam-and-polyglot-uis.md) *(Accepted)* — Built-in Pi Roam chrome & framework-free polyglot UIs
- [`adr:builtin-pi-roam-shell`](docs/adr/builtin-pi-roam-shell.md) *(Accepted)* — Built-in Pi Roam shell instead of a custom `WorkspaceApp`
- [`adr:code-is-single-source-of-truth`](docs/adr/code-is-single-source-of-truth.md) *(Accepted)* — Code is the single source of truth
- [`adr:per-language-layout-and-gates`](docs/adr/per-language-layout-and-gates.md) *(Accepted)* — Per-language repo layout
- [`adr:pi-roam-things-and-vault-storage`](docs/adr/pi-roam-things-and-vault-storage.md) *(Accepted)* — Pi Roam storage for plugins, service-owned state for daemons
- [`adr:polyglot-services-and-thin-ts-adapters`](docs/adr/polyglot-services-and-thin-ts-adapters.md) *(Accepted)* — Polyglot services + single generic TS bridge (`igouss.apps`)
- [`adr:rust-wayland-daemon-over-tailscale`](docs/adr/rust-wayland-daemon-over-tailscale.md) *(Proposed)* — Rust Wayland host & sandbox daemon over HTTP/WS
- [`adr:separate-repos-per-component`](docs/adr/separate-repos-per-component.md) *(Accepted)* — Independent repos per component
- [`adr:specs-and-adrs-are-falsifiable-assumptions`](docs/adr/specs-and-adrs-are-falsifiable-assumptions.md) *(Accepted)* — Falsifiable assumptions; refactor cleanly, no compat shims
- [`adr:test-behavior-via-small-public-api`](docs/adr/test-behavior-via-small-public-api.md) *(Accepted)* — Small public APIs; test behavior only
- [`adr:unmodified-community-plugins`](docs/adr/unmodified-community-plugins.md) *(Accepted)* — Unmodified community plugins inside built-in Pi Roam
