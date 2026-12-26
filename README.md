# Workspace

Standalone Pi Roam App (`igouss.workspace.app`, plugin `igouss.workspace`) composing AI coding in isolated micro-VM sandboxes, code editing, Kanban orchestration, multi-host terminals/SSH, and lightweight Wayland Linux GUI streaming on native Pi Roam primitives.

## Cross-Repo Topology

| Capability | Repository | Plugin / Kind | Role |
| :--- | :--- | :--- | :--- |
| **Workspace Shell** | `igouss/pi-roam-workspace` *(this repo)* | `igouss.workspace` | Standalone `appView` over `PaneLayout` & `SessionFrame`, rail, URL router, public contracts |
| **AI Sandboxes** | `igouss/pi-roam-gondolin` | `igouss.gondolin` | Gondolin micro-VMs, checkpoints, `Sandbox.fork`, `SandboxStartPicker` |
| **Wayland GUI Apps** | `igouss/pi-roam-wayland-gui` *(Phase 4)* | `igouss.wayland-gui` | Headless Wayland + `wayvnc` (`0o700` Unix socket) / noVNC for Wayland apps |
| **Code Editor** | `rcarmo/pi-roam-plugins` (`plugins/editor`) | `rcarmo.editor` | `FileViewers` (`Edit` tab) & `SessionParts` side-pane |
| **Kanban & Orchestrator** | `mitsuhiko/pi-kanban-orchestrator` | `mitsuhiko.kanbanestrator` | Board, parallel worktree agents, diff review via `<HostedView>` |
| **Terminals & Remote Hosts** | Pi Roam `pi.terminals`/`pi.ssh`, `igouss/pi-roam-relay`, `igouss/pi-roam-rexweb`, `rcarmo.webterm` | `pi.environments.machine` | Session-less Ghostty / Rex shells across local, Gondolin, Relay, and SSH hosts |
| **Declarative Packaging** | `igouss/devbox-nix` | Nix flake + `framework.nix` | Packaging, contract staging, cross-version `tsc`, live multi-plugin smoke test |

## Docs

- [`AGENTS.md`](AGENTS.md)
- [`ARCHITECTURE.md`](ARCHITECTURE.md)
- [`spec/README.md`](spec/README.md) · [`spec/sandbox-fork-launcher.md`](spec/sandbox-fork-launcher.md) · [`spec/wayland-gui.md`](spec/wayland-gui.md) · [`spec/devbox-integration.md`](spec/devbox-integration.md)
- [`docs/adr/`](docs/adr/)
