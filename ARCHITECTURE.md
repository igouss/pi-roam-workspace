# Architecture — Personal Workspace

Defines architectural intent, polyglot boundaries, and Pi Roam integration (`D10`).

## 1. Design Philosophy

The Personal Workspace is a **polyglot composition of built-in Pi Roam apps, unmodified community plugins, and standalone services**—never forking Pi Roam, never building a custom React workbench (`D1`, `D8`), and never forcing one language across components (`D2`):

1. **Built-in Pi Roam as shell & trust fabric (`D4`, `D8`):** Use native `pi.coding` (`PaneLayout`, `SessionFrame`, `CodingRailSections`, `SessionParts`, `LocationPicker`), `Home` (`HomeParts`), App Switcher, ⌘K, `Places`, `Things`, `Secrets`, `pi-env`, and `CodeMode` directly.
2. **Best technology per component (`D1`, `D2`):** Write one reusable zero-dep TS bridge (`igouss/pi-roam-apps`) once; every new standalone service (Rust `pi-wayland-guid`, future Journal/CI/Web IDE) needs **zero TypeScript code** and serves its own framework-free UI.
3. **Standard multi-host & sandbox transport (`D2`, `D7`):** Standalone services speak **HTTP/WS (or WebTransport/WebRTC)** over **Tailscale Serve (`svc:<name>`)** (`Tailscale-User-Login` + `LoadCredential` token) for host/remote boxes, or **`pi-env` / Gondolin ingress** for in-sandbox services—reserving `0o700` Unix sockets strictly for private internal child IPC.
4. **Zero custom cross-repo contracts (`D5`, `D6`):** Community plugins (`rcarmo.editor`, `rcarmo.webterm`, `mitsuhiko.kanbanestrator`) and `igouss.rexweb` run unmodified inside built-in `pi.coding` and `Home`.

## 2. Self-Registering Polyglot Pattern (`igouss.apps`)

- **Service Manifest (`GET /.well-known/pi-service.json`):** Each standalone service declares `{ id, title, icon, url, sidePane?, tools[] }` so `igouss.apps` auto-registers `HomeParts` tiles, `CodingRailSections` links, `SessionParts` iframes, and RBAC-checked `CodeMode` tools with zero per-service TS repos.
- **Universal "Send to Agent" Bus:** `igouss.apps`'s iframe host handles one 4-field `postMessage` envelope (`{ source, kind: "text" | "image" | "action", summary, payload }`) shared across `pi-wayland-guid`, `rexweb`, CI/CD, and Journal.
- **Declarative Assembly:** One vertical module in `igouss/devbox-nix` pins the service binary, systemd unit, Tailscale `svc:<name>`, and `igouss.apps` registry entry.

## 3. Architecture Decision Records

- [`D1`](docs/adr/D1-builtin-pi-roam-and-polyglot-uis.md) *(Accepted)* — Avoid custom React UIs; use built-in Pi Roam chrome & framework-free polyglot UIs
- [`D2`](docs/adr/D2-polyglot-services-and-thin-ts-adapters.md) *(Accepted)* — Polyglot services + single generic TS bridge (`igouss.apps`)
- [`D3`](docs/adr/D3-per-language-layout-and-gates.md) *(Accepted)* — Per-language repo layout
- [`D4`](docs/adr/D4-pi-roam-things-and-vault-storage.md) *(Accepted)* — Pi Roam `Things`, `Store`, and `Secrets` for Pi-native state
- [`D5`](docs/adr/D5-unmodified-community-plugins.md) *(Accepted)* — Unmodified community plugins inside built-in Pi Roam
- [`D6`](docs/adr/D6-separate-repos-per-component.md) *(Accepted)* — Independent repos per component with zero cross-repo contract staging
- [`D7`](docs/adr/D7-rust-wayland-daemon-over-tailscale.md) *(Proposed)* — Rust Wayland host & sandbox daemon (`pi-wayland-guid`) over HTTP/WS
- [`D8`](docs/adr/D8-builtin-pi-roam-shell.md) *(Accepted)* — Use built-in Pi Roam shell (`pi.coding` + `Home`) instead of a custom `WorkspaceApp`
- [`D9`](docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md) *(Accepted)* — Falsifiable assumptions; refactor cleanly, no compat shims
- [`D10`](docs/adr/D10-code-is-single-source-of-truth.md) *(Accepted)* — Code is the single source of truth
- [`D11`](docs/adr/D11-avoid-regex-use-proper-parsers.md) *(Accepted)* — Avoid regexes; use proper parsers and string primitives
- [`D12`](docs/adr/D12-test-behavior-via-small-public-api.md) *(Accepted)* — Small public APIs; test behavior only
