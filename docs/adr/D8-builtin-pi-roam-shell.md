# D8: Use Built-In Pi Roam Shell (`pi.coding` + `Home`) Instead of a Custom `WorkspaceApp`

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Pi Roam already ships built-in coding, home, navigation, and session extension points. Maintaining a custom standalone React `WorkspaceApp` adds UI/contract overhead with no proven gap.

## Decision

Compose the Personal Workspace directly on Pi Roam's **built-in `pi.coding` and `Home` apps** (zero custom `WorkspaceApp` shell, zero proprietary workspace place, zero cross-repo contract staging). Use native extension points for `igouss.gondolin`, unmodified community plugins, `igouss.rexweb`, and `igouss.apps`.

## Revisit When

- Daily use reveals a real navigation or split-layout bottleneck that built-in chrome cannot solve—add a thin shell then without modifying standalone services.

## Trade-offs

| Dimension | Built-In Pi Roam Shell (Chosen) | Custom `WorkspaceApp` | Forking Pi Roam |
| :--- | :--- | :--- | :--- |
| React/TS maintenance | Near zero; inherits upstream upgrades | Heavy shell + cross-repo contracts | Permanent fork burden |
| Community plugins | Native compatibility | Custom host adapters required | Breaks upstream plugins |
| Layout control | Built-in chrome + `rexweb` | Bespoke layout | Full control, highest cost |
