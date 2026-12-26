# D6: Separate GitHub Repository per Independent Workspace Component

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** The Personal Workspace spans distinct lifecycles and dependencies: the pure workspace shell (`pi-roam-workspace`), Gondolin micro-VM sandboxes (`pi-roam-gondolin`), lightweight Wayland/Hyprland GUI streaming (`pi-roam-wayland-gui`), tailnet relay (`pi-roam-relay`), Rex multiplexer (`pi-roam-rexweb`), and future Web IDE / CI/CD plugins.

## Decision

Keep each first-party component in its own GitHub repository under `igouss/`, matching the existing `igouss/pi-roam-*` pattern, and assemble, cross-version typecheck, and live-boot smoke-test them together declaratively in `igouss/devbox-nix`. All related repositories remain mounted together in the shared development project so AI agents and humans can navigate across component boundaries seamlessly.

## Trade-offs

| Dimension | Separate Repo per Component (Chosen) | Single Monorepo for All Plugins |
| :--- | :--- | :--- |
| Modularity & independent install (`pi-roam plugin install`) | Every plugin is independently installable, testable, and reusable outside the workspace | Requires subpath install or staging scripts |
| Dependency & runtime isolation | `pi-roam-workspace` stays zero-dep while `pi-roam-gondolin` / `pi-roam-wayland-gui` manage native/asset deps independently | Shared lockfile & mixed CI runtimes |
| Cross-repo changes | Coordinated via pinned inputs in `devbox-nix` and cross-version `tsc` / `pi-plugins-live-smoke` | Atomic single-PR edits across plugins |
