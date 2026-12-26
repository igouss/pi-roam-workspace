# Personal Workspace

Architecture, specs, and ADRs for a polyglot Personal Workspace built on unmodified Pi Roam (`pi.coding` + `Home` + App Switcher + ⌘K), a single generic service bridge (`igouss.apps`), Tailscale HTTPS/WS (`svc:*`), and `devbox-nix`.

## Components

| Capability | Repo | Tech | Integration |
| :--- | :--- | :--- | :--- |
| **Shell, AI, Files, Terminals** | Upstream Pi Roam (unmodified) | Built-in `pi.coding` & `Home` | `PaneLayout`, `SessionFrame`, `pi.files`, `pi.terminals`, `Things`, `Secrets`, `CodeMode` |
| **Polyglot Bridge** | `igouss/pi-roam-apps` *(PH3)* | ~120-LOC TS (written once) | Auto-registers `/.well-known/pi-service.json` services (`HomeParts`, `SessionParts`, `CodeMode`, `postMessage` bus) |
| **Editor & Kanban** | `rcarmo/pi-roam-plugins`, `mitsuhiko/pi-kanban-orchestrator` | Community TS (unmodified) | Native `FileViewers`, `SessionParts`, `Home`, App Switcher |
| **AI Sandboxes** | `igouss/pi-roam-gondolin` | TS (`gondolin` SDK) | Micro-VMs, `Sandbox.fork`, built-in `LocationPicker` |
| **Rex & 3D/HTML Viewers** | `igouss/pi-roam-rexweb` | Native `rexweb` + TS | `SessionParts`, `FileViewers`, `rex.control.v1` tools, Tailscale `svc:rexweb` |
| **Wayland GUI (Host & Sandbox)** | `igouss/pi-wayland-gui` *(PH3)* | Pure Rust daemon (0 TS) | `pi-wayland-guid` via `igouss.apps` over Tailscale `svc:gui` & Gondolin ingress (`wayvnc` → VA-API) |
| **Remote & Assembly** | `igouss/pi-roam-relay`, `igouss/devbox-nix` | TS + Nix | Tailscale `svc:*` ingress, `pi-env`, systemd units, live smoke checks |

## Docs

[`AGENTS.md`](AGENTS.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`spec/README.md`](spec/README.md) · [`docs/adr/`](docs/adr/)
