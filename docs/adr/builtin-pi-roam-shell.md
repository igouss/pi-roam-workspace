# Built-In Pi Roam Shell, Unmodified Community Plugins & Cohesive TypeScript UI

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Pi Roam provides a cohesive shell, design system, reactive state model, and native plugin extension points. Replacing the shell creates heavy maintenance overhead, while embedding separate web UIs via iframes breaks UX cohesion, focus/clipboard ergonomics, and tight integration with Pi Roam state.

## Decision

Compose the Personal Workspace directly on Pi Roam's **built-in shell and native UI** with zero Pi Roam fork, zero custom shell replacement, and zero iframe-embedded UIs:

1. **Cohesive TypeScript frontend:** Keep frontend UI simple and build directly on top of Pi Roam's existing TypeScript/React UI primitives and native extension points.
2. **Polyglot logic behind TS UI:** Use other languages (primarily compiled to WASM, or standalone services when out-of-process execution is genuinely required) for domain/compute/system work while keeping user-facing UI unified in TypeScript.
3. **Unmodified community plugins:** Package and enable community plugins unmodified via declarative Nix assembly—zero source patches, zero forks. Concrete plugin selections live in Nix config, not in prose.

## Revisit When

- Daily use of built-in Pi Roam reveals a concrete navigation or layout bottleneck that native extension points cannot solve.
- An upstream community plugin breaks compatibility with a pinned Pi Roam release or is abandoned—replace it rather than maintaining patches.

## Trade-offs

| Dimension | Built-In Pi Roam + Cohesive TS UI (Chosen) | Iframe-Embedded Standalone UIs | Custom Shell / Fork |
| :--- | :--- | :--- | :--- |
| UX & state cohesion | Native design tokens, focus, keyboard, and reactive state | Fragmented UI, iframe focus/clipboard/CSP friction | High upfront & upgrade cost |
| Maintenance surface | Minimal UI glue; inherits upstream upgrades | Separate frontend stacks + cross-origin bus | Permanent fork/merge burden |
| Backend language freedom | Polyglot via WASM or APIs behind thin TS views | Any web stack | Locked to fork stack |
