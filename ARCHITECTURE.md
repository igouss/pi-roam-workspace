# Architecture — Personal Workspace

High-level architectural intent, polyglot boundaries, and Pi Roam integration.

## 1. Design Philosophy

Compose the workspace from **unmodified Pi Roam, unmodified community plugins, and standalone polyglot services**—no Pi Roam fork, no custom React workbench (`adr:builtin-pi-roam-shell`), and no single-language lock-in (`adr:polyglot-services-and-thin-ts-adapters`):

1. **Built-in shell & trust fabric (`adr:pi-roam-things-and-vault-storage`, `adr:builtin-pi-roam-shell`):** Use Pi Roam's native `pi.coding` and `Home` UI, `Places`, `Things`, `Secrets`, `pi-env`, and `CodeMode` directly, with community plugins run unmodified.
2. **Polyglot services via one generic bridge (`adr:polyglot-services-and-thin-ts-adapters`, Proposed):** One reusable TS bridge (`igouss/pi-roam-apps`) discovers standalone services through a manifest (`GET /.well-known/pi-service.json`) and mediates a shared browser-to-agent `postMessage` bus, so new services need zero TS code.
3. **Standard multi-host & sandbox transport (`adr:polyglot-services-and-thin-ts-adapters`, `adr:rust-wayland-daemon-over-tailscale`):** Standalone services speak HTTP/WS (or WebTransport/WebRTC) over Tailscale Serve (`svc:*`) or sandbox ingress; private local IPC stays internal to a daemon.
4. **Zero custom cross-repo contracts (`adr:separate-repos-per-component`):** Community plugins and first-party repos assemble declaratively in `igouss/devbox-nix`.

## 2. Architecture Decision Records

- [`adr:builtin-pi-roam-shell`](docs/adr/builtin-pi-roam-shell.md) *(Accepted)* — Built-in Pi Roam shell, unmodified community plugins, and framework-free polyglot UIs
- [`adr:pi-roam-things-and-vault-storage`](docs/adr/pi-roam-things-and-vault-storage.md) *(Accepted)* — Pi Roam storage for plugins, service-owned state for daemons
- [`adr:polyglot-services-and-thin-ts-adapters`](docs/adr/polyglot-services-and-thin-ts-adapters.md) *(Proposed)* — Polyglot services + single generic TS bridge (`igouss.apps`)
- [`adr:rust-wayland-daemon-over-tailscale`](docs/adr/rust-wayland-daemon-over-tailscale.md) *(Proposed)* — Rust Wayland host & sandbox daemon over HTTP/WS
- [`adr:separate-repos-per-component`](docs/adr/separate-repos-per-component.md) *(Accepted)* — Independent repos per component
