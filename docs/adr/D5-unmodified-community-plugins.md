# D5: Use Community Plugins Unmodified Inside Built-In Pi Roam

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Mature community Pi Roam plugins (`rcarmo.editor`, `rcarmo.webterm`, `mitsuhiko.kanbanestrator`) are built directly for Pi Roam's native `pi.coding` (`SessionParts`, `useSessionTabs()`), `pi.files` (`FileViewers`), and `Home`/App Switcher. (`superdao.journal` hardcodes user/vault config in `profile.ts` and is skipped in favor of a future polyglot journal.)

## Decision

Package and enable `rcarmo.editor`, `rcarmo.webterm`, and `mitsuhiko.kanbanestrator` unmodified in `devbox-nix` and use them directly inside Pi Roam's built-in `pi.coding` and `Home` apps—zero custom adapter wrappers, zero source patches, zero forks.

## Revisit When

- An upstream community plugin breaks compatibility with a pinned `pi-suite` release or is abandoned—replace it with a focused standalone service or native plugin rather than maintaining source patches.

## Trade-offs

| Dimension | Unmodified in Built-In Pi Roam (Chosen) | Wrapped Behind Custom `WorkspaceApp` Adapters | Forked / Rebuilt In-House |
| :--- | :--- | :--- | :--- |
| Adapter code to maintain | Zero | Custom host/discovery wrappers per plugin | Full editor & Kanban maintenance |
| Upstream upgrade compatibility | Automatic | Must track both Pi Roam and plugin contracts | Permanent merge tax |
