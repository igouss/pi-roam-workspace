# D1: Use React + Elanor instead of Effect UI inside Pi Roam Web Facets

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** `igouss/architecture` (`profiles/TYPESCRIPT.md`) defaults TypeScript web UIs to Effect UI (`effect/ui/html`, `effect/ui/kit`). However, Pi Roam's browser host (`@earendil-works/pi-roam/v1/web`) is a React + Elanor runtime (`appView`, `thingPage`, `HostedView`, `Components`, `useWorkspace`, `useHeld`, `useLinks`).

## Decision

Author Pi Roam web facets (`*.tsx`) in React + `@earendil-works/elanor-react`, keeping all UI components thin and delegating state machines, routing, and resolution to pure synchronous TypeScript modules under `core/`.

## Revisit When

- Pi Roam adds a framework-agnostic web facet mount or native Effect UI adapter so `<HostedView>` and Chord hooks no longer require React + Elanor.
- A workspace surface moves out of Pi Roam's browser facet into a standalone web app or native desktop client where Effect UI applies directly.

## Trade-offs

| Dimension | React + Elanor (Chosen) | Effect UI inside Pi Roam |
| :--- | :--- | :--- |
| Native `<HostedView>` composition (`superdao.journal`, `pi-kanban-orchestrator`, `rcarmo.editor`) | First-class, zero bridge overhead | Requires mounting a separate DOM island; loses React context, Chord hooks, and Elanor theme tokens |
| `devbox-nix/modules/pi-plugins/framework.nix` compatibility | Passes eval-time Elanor/TSX and Chromium `componentPage` gates natively | Requires custom bundler and runtime npm dependency |
| Alignment with `profiles/TYPESCRIPT.md` | Deliberate deviation; mitigated by keeping `.tsx` thin and testing `core/` purely | Matches TS profile directly |
| Zero runtime npm dependencies | Yes (host provides React & Elanor) | No (must bundle `effect` + `effect/ui`) |
