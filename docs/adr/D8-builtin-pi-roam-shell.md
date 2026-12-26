# D8: Use Built-In Pi Roam Shell (`pi.coding` + `Home`) Instead of a Custom `WorkspaceApp`

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Pi Roam already ships `pi.coding` (`PaneLayout`, `SessionFrame`, `CodingRailSections`, `SessionParts`, `LocationPicker`), `Home` (`HomeParts`), App Switcher, and ⌘K. Maintaining a custom standalone React `WorkspaceApp` adds heavy UI/contract complexity with no proven gap.

## Decision

Compose the Personal Workspace directly on Pi Roam's **built-in `pi.coding` and `Home` apps** (zero custom `WorkspaceApp` React shell, zero proprietary `WorkspacePlace`, zero cross-repo workspace contract package):
1. **Built-in navigation & layout:** Use `HomeParts` tiles, `CodingRailSections` shortcuts, App Switcher, ⌘K, `pi.coding`'s `PaneLayout`/`SessionFrame`, and `rexweb` for multiplexed terminal/viewer tiling.
2. **Direct native extension points:** `igouss.gondolin` extends built-in `LocationPicker` / Sandbox pages; unmodified community plugins (`rcarmo.editor`, `rcarmo.webterm`, `mitsuhiko.kanbanestrator`) and `igouss.rexweb` run natively; polyglot services (`pi-wayland-guid`, future Journal/CI/Web IDE) plug in via thin ~60–100-LOC TS adapters (`HomeParts` + `SessionParts` iframe + `CodeMode` tools).

## Revisit When

- Daily use of `pi.coding` + `Home` + `rexweb` + `pi-wayland-guid` reveals a real navigation or cross-tool split bottleneck that built-in chrome cannot solve—add a thin shell then without touching any polyglot service.

## Trade-offs

| Dimension | Built-In `pi.coding` + `Home` (Chosen) | Custom Standalone `WorkspaceApp` | Forking Pi Roam |
| :--- | :--- | :--- | :--- |
| React/TS code & maintenance | Near zero; inherits all upstream Pi Roam upgrades | Heavy React shell + cross-repo contracts | Permanent fork burden |
| Community plugin compatibility | 100% native (`useSessionTabs()`, `SessionParts`) | Requires custom adapters & `<HostedView>` wiring | Breaks upstream plugins |
| Navigation & splits | Built-in rail + App Switcher + ⌘K + `rexweb` | Bespoke 3-section rail + arbitrary splits | Full control, highest cost |
