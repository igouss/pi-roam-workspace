# Pi Roam Personal Workspace (`igouss.workspace`)

A **standalone Pi Roam App** (`igouss.workspace.app`) built directly on Pi Roam's foundational libraries (`PaneLayout`, `SessionFrame`, `HostedView`, `FileViewers`, `KeptTerminals`, and standard `Places`) with a modular **Surface & Capability Registry Model** that brings together AI coding in isolated micro-VM sandboxes, code editing, Kanban orchestration, daily journaling, multi-host terminals/SSH, and lightweight Wayland Linux GUI streaming — while staying cleanly extensible for future surfaces such as a **Web IDE** and **CI/CD**.

> **Status:** Architecture, ADRs (`D1`–`D9`), specifications, mechanical architecture fitness functions, and vertical slice roadmap complete — ready for Slice `S0` implementation. Start with [`AGENTS.md`](AGENTS.md) and [`spec/README.md`](spec/README.md).

## Component & Repository Topology

Each major capability lives in its own repository (first-party under `igouss/` or an unmodified upstream community plugin packaged declaratively via [`igouss/devbox-nix`](https://github.com/igouss/devbox-nix)) with **strictly unidirectional dependencies** (`igouss.workspace` stays zero-dep; downstream plugins contribute inward via `@igouss/pi-roam-workspace/contract.web` tokens/registries):

| Capability | Repository | Plugin / Kind | Role in Workspace |
| :--- | :--- | :--- | :--- |
| **Workspace Shell & Component Model** | `igouss/pi-roam-workspace` *(this repo)* | `igouss.workspace` | Standalone Pi Roam `appView` over `PaneLayout` & `SessionFrame`, persistent rail, URL router, extension registries/tokens, and zero-import adapters |
| **AI Sandboxes (Existing / New / Fork)** | `igouss/pi-roam-gondolin` | `igouss.gondolin` | Local Gondolin micro-VMs (`devbox-sandbox:latest`), `.qcow2` checkpoints, policy-checked `Sandbox.fork`, and `SandboxStartPicker` contributed to `SandboxLauncherToken` |
| **Wayland GUI Apps** | `igouss/pi-roam-wayland-gui` *(Phase 4)* | `igouss.wayland-gui` | Headless Wayland compositor + `wayvnc` (`0o700` Unix socket) / noVNC (upgradable to VA-API H.264 + WebCodecs) for Wayland apps like Antigravity |
| **Code Editor** | `rcarmo/pi-roam-plugins` (`plugins/editor`) | `rcarmo.editor` | CodeMirror 6 + Shiki + Vim `FileViewers` (`Edit` tab in `code` surface) and `SessionParts` side-pane inside `SessionFrame` (coexists with future Web IDE) |
| **Kanban Board & Orchestrator** | `mitsuhiko/pi-kanban-orchestrator` | `mitsuhiko.kanbanestrator` | Board, parallel agents in worktrees, side-by-side diff review, and Review Inbox (hosted via `<HostedView>`) |
| **Work Journal** *(deferred)* | Future native Pi Roam plugin | `capability: "journal"` | Deferred (`superdao.journal` skipped); drops in cleanly via `WorkspaceSurfaces` later |
| **Terminals & Remote Hosts** | Pi Roam `pi.terminals` (`KeptTerminals`) & `pi.ssh`, `igouss/pi-roam-relay`, `igouss/pi-roam-rexweb`, `rcarmo.webterm` *(in `SessionFrame`)* | `pi.environments.machine` | Persistent session-less Ghostty / Rex shells on `This device`, Gondolin VMs, Tailscale Relay hosts, or SSH hosts |
| **Declarative Packaging & Smoke Gate** | `igouss/devbox-nix` | Nix flake + `framework.nix` | Pins, packages, stages contracts, typechecks, and live-boot smoke-tests all plugins together |

## Documentation Index

- **[`AGENTS.md`](AGENTS.md)** — Onboarding instructions, architectural guardrails, reference paths, and fitness-check commands for AI coding agents.
- **[`ARCHITECTURE.md`](ARCHITECTURE.md)** — 4-layer architecture, standalone `WorkspaceApp` over Pi Roam primitives (`PaneLayout`, `SessionFrame`), Surface/Capability Registry Model, and alignment with `igouss/architecture`.
- **[`spec/README.md`](spec/README.md)** — Master EARS product specification, domain model, invariants, properties, external `[verify PH<N>]` claims, and ordered vertical slice roadmap (`S0`–`S12`).
- **[`spec/sandbox-fork-launcher.md`](spec/sandbox-fork-launcher.md)** — Phase 1 implementation spec for `Sandbox.fork` and `SandboxStartPicker` in `igouss/pi-roam-gondolin`.
- **[`spec/wayland-gui.md`](spec/wayland-gui.md)** — Phase 4 spike-gated implementation spec for lightweight Wayland GUI streaming in `igouss/pi-roam-wayland-gui`.
- **[`spec/devbox-integration.md`](spec/devbox-integration.md)** — Phase 3 `framework.nix` updates, declarative packaging, contract staging, and smoke-test plan for `igouss/devbox-nix`.
- **[`docs/adr/`](docs/adr/)** — Architecture Decision Records (`D1`–`D9`), each treated as a falsifiable working assumption with explicit `## Revisit When` triggers and mechanical fitness checks.
