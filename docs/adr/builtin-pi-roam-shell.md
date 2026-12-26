# Use Built-In Pi Roam Shell, Unmodified Community Plugins & Polyglot UIs

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Pi Roam already ships built-in `pi.coding` and `Home` chrome plus native extension points (`SessionParts`, `FileViewers`, `HomeParts`, `CodingRailSections`). Mature community plugins (`rcarmo.editor`, `rcarmo.webterm`, `mitsuhiko.kanbanestrator`) target these native points directly (`superdao.journal` hardcodes user/vault config in `profile.ts` and is skipped), while standalone services served over HTTPS/WS do not need React or TypeScript UIs.

## Decision

Compose the Personal Workspace directly on Pi Roam's **built-in `pi.coding` and `Home` apps** with zero custom React `WorkspaceApp` shell, zero Pi Roam fork, and zero cross-repo contract staging:
1. **Minimal React/TS surface:** Confine TypeScript/React strictly to unavoidable native Pi Roam SDK plugins (`igouss.gondolin`, `igouss.tailscale`, and future generic bridge glue); let standalone services (e.g., `rexweb`, future `pi-wayland-guid`) serve their own framework-free web UIs over authenticated HTTPS/WS.
2. **Unmodified community plugins:** Package and enable `rcarmo.editor`, `rcarmo.webterm`, and `mitsuhiko.kanbanestrator` unmodified in `igouss/devbox-nix`—zero custom adapter wrappers, zero source patches, zero forks.

## Revisit When

- Daily use of built-in Pi Roam + `rexweb` reveals a concrete navigation or split-layout bottleneck that built-in extension points cannot solve.
- An upstream community plugin breaks compatibility with a pinned `pi-suite` release or is abandoned—replace it with a focused standalone service or native plugin rather than maintaining patches.

## Trade-offs

| Dimension | Built-In Pi Roam + Unmodified Plugins + Polyglot UIs (Chosen) | Custom React `WorkspaceApp` / Wrapped Adapters | Forking Pi Roam / Community Plugins |
| :--- | :--- | :--- | :--- |
| React/TS maintenance | Minimal host glue only; inherits upstream upgrades | Full custom shell + cross-repo contracts & adapters | Permanent fork and merge burden |
| Community plugins | Native compatibility, zero patches | Custom host/discovery wrappers per plugin | Breaks upstream releases |
| UI stack freedom | Any language/web stack over HTTPS/WS | Locked to React/TS | Locked to one stack |
