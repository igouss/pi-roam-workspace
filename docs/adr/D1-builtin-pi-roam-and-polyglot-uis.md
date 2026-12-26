# D1: Avoid Custom React UIs — Use Built-In Pi Roam Chrome & Framework-Free Polyglot UIs

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Pi Roam's browser host is React-based, whereas standalone workspace services served over HTTPS/WS do not need React or TypeScript UIs.

## Decision

Do not build custom React workbenches or component UIs. Reuse Pi Roam's built-in shell chrome as-is, confine React/TS strictly to minimal host glue and unavoidable native SDK hooks, and let standalone services serve their own framework-free web UIs over authenticated HTTPS/WS.

## Revisit When

- Daily use of built-in Pi Roam + `rexweb` reveals a concrete navigation gap that built-in extension points cannot solve.
- Pi Roam adds a framework-agnostic web mount.

## Trade-offs

| Dimension | Built-In Pi Roam + Polyglot UIs (Chosen) | Custom React `WorkspaceApp` | Portal Bridge |
| :--- | :--- | :--- | :--- |
| React/TS owned | Minimal host glue only | Full custom shell + contracts | Portal bridge + bundled runtime |
| Community plugins | Native compatibility | Custom adapters required | Context/portal friction |
| UI stack freedom | Any language/web stack over HTTPS | Locked to React/TS | Locked to one JS stack |
