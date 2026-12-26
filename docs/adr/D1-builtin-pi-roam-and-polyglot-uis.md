# D1: Avoid Custom React UIs — Use Built-In Pi Roam Chrome & Framework-Free Polyglot UIs

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Pi Roam's browser host (`@earendil-works/pi-roam/v1/web`) is React-based, whereas the user prefers avoiding React and TypeScript outside thin host glue. Standalone components served over Tailscale HTTPS/WS do not need React or Elanor at all.

## Decision

Do not build custom React/Elanor workbenches or component UIs. Use Pi Roam's built-in `pi.coding` + `Home` chrome as-is, confine React/TS strictly to tiny (~15-line) `HomeParts` / `CodingRailSections` / `SessionParts` iframe/link shims and unavoidable native SDK hooks (e.g., `LocationPicker` in `pi-roam-gondolin`), and let standalone components serve their own framework-free UIs (HTML/CSS/WebSockets/Canvas/WebCodecs/WASM) over Tailscale HTTPS/WS.

## Revisit When

- Daily use of `pi.coding` + `Home` + `rexweb` reveals a concrete navigation gap that cannot be solved with `CodingRailSections`, `HomeParts`, or `SessionParts`.
- Pi Roam adds a framework-agnostic web mount.

## Trade-offs

| Dimension | Built-In Pi Roam + Framework-Free Polyglot UIs (Chosen) | Custom React + Elanor `WorkspaceApp` | Effect UI Root via React Portals |
| :--- | :--- | :--- | :--- |
| React/TS code owned | Near zero (~15-line shims only) | ~2k+ LOC shell + custom AST lints | React portal bridge + bundled `effect` |
| Native Pi Roam & community plugins | 100% native (`rcarmo.editor`, `kanbanestrator`, `rexweb`) | Requires custom adapters & contracts | High portal/context friction |
| UI freedom for new tools | Full (any language & web stack over HTTPS) | Locked into React/TS | Locked into one alt-JS stack |
