# Pi Roam Personal Workspace (`igouss.workspace`)

A standalone **Pi Roam App** built on a modular **Component & Surface Registry Model** that brings together AI coding in isolated micro-VM sandboxes, code editing, Kanban orchestration, daily journaling, multi-host terminals/SSH, and lightweight Wayland/Hyprland Linux GUI streaming — while staying cleanly extensible for future surfaces such as a **Web IDE** and **CI/CD**.

> **Status:** Architecture, specifications, ADRs, and vertical slice roadmap complete — ready for Slice `S1` implementation. Start with [`AGENTS.md`](AGENTS.md) and [`spec/README.md`](spec/README.md).

## Component & Repository Topology

Each major capability lives in its own repository (either first-party under `igouss/` or an unmodified upstream community plugin packaged declaratively via [`igouss/devbox-nix`](https://github.com/igouss/devbox-nix)) and plugs into `igouss.workspace` through its public registries:

| Capability | Repository | Plugin / Kind | Role in Workspace |
| :--- | :--- | :--- | :--- |
| **Workspace Shell & Component Model** | `igouss/pi-roam-workspace` *(this repo)* | `igouss.workspace` | Standalone Pi Roam App (`appView`), persistent rail, URL router, split host, extension registries, and thin ACL adapters |
| **AI Sandboxes (Existing / New / Fork)** | `igouss/pi-roam-gondolin` | `igouss.gondolin` | Local Gondolin micro-VMs (`devbox-sandbox:latest`), `.qcow2` checkpoints, CoW `fork`, and `SandboxStartPicker` |
| **Wayland / Hyprland GUI Apps** | `igouss/pi-roam-wayland-gui` *(Phase 4)* | `igouss.wayland-gui` | Headless Hyprland + `wayvnc`/noVNC (upgradable to VA-API H.264 + WebCodecs) for Wayland apps like Antigravity |
| **Code Editor** | `rcarmo/pi-roam-plugins` (`plugins/editor`) | `rcarmo.editor` | CodeMirror 6 + Shiki + Vim editor over `pi-env` (swappable later for a Web IDE) |
| **Kanban Board & Orchestrator** | `mitsuhiko/pi-kanban-orchestrator` | `BoardKind` | Board, parallel agents in worktrees, side-by-side diff review, and Review Inbox (hosted via `<HostedView>`) |
| **Work Journal** | `T3-Venture-Labs-Limited/pi-roam-plugins` (`journal`) | `superdao.journal` | Guided daily Markdown notes + habit board (hosted via `<HostedView>`) |
| **Terminals & Remote Hosts** | Pi Roam `pi.terminals` & `pi.ssh`, `rcarmo.webterm`, `igouss/pi-roam-relay`, `igouss/pi-roam-rexweb` | `pi.environments.machine` | Persistent Ghostty / Rex shells on `This device`, any Gondolin VM, any Tailscale Relay host, or any SSH host |
| **Declarative Packaging & Smoke Gate** | `igouss/devbox-nix` | Nix flake + `framework.nix` | Pins, packages, configures, typechecks, and live-boot smoke-tests all plugins together |

## Documentation Index

- **[`AGENTS.md`](AGENTS.md)** — Onboarding instructions, rules, reference paths, and commands for AI coding agents.
- **[`ARCHITECTURE.md`](ARCHITECTURE.md)** — 4-layer architecture, Component & Surface Registry Model, Pi Roam foundational library usage, and alignment/deviations from `igouss/architecture`.
- **[`spec/README.md`](spec/README.md)** — Master EARS product specification, domain model, invariants, properties, external `[verify PH<N>]` claims, and ordered vertical slice roadmap (`S1`–`S12`).
- **[`spec/sandbox-fork-launcher.md`](spec/sandbox-fork-launcher.md)** — Phase 1 implementation spec for `Sandbox.fork` and `SandboxStartPicker` in `igouss/pi-roam-gondolin`.
- **[`spec/wayland-gui.md`](spec/wayland-gui.md)** — Phase 4 implementation spec for lightweight Wayland/Hyprland GUI streaming in `igouss/pi-roam-wayland-gui`.
- **[`spec/devbox-integration.md`](spec/devbox-integration.md)** — Phase 3 declarative packaging, plugin configuration, and smoke-test plan for `igouss/devbox-nix`.
- **[`docs/adr/`](docs/adr/)** — Architecture Decision Records (`D1`–`D7`), each with an explicit `## Trade-offs` table.
