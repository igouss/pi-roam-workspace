# Polyglot Cores (WASM-First) & Deferred Generic TS Bridge

- **Status:** Proposed
- **Date:** 2026-12-26
- **Context:** Pi Roam loads plugin facets and UI in TypeScript, while domain logic, compute, and OS-level capabilities often fit better in other languages (such as Rust). At the same time, keeping the frontend unified in Pi Roam's TypeScript UI avoids iframe fragmentation, and building a generic bridge before multiple services actually need it risks premature abstraction.

## Decision

Keep frontend UI in TypeScript on Pi Roam (`adr:builtin-pi-roam-shell`) while allowing polyglot implementation behind it:

1. **WASM-first polyglot cores:** Prefer compiling non-TS domain/compute modules to **WASM** so they run in-process inside Pi Roam with zero network hop, zero separate daemon lifecycle, and direct TypeScript UI bindings.
2. **Standalone services only when out-of-process is required:** When a capability needs OS privileges, independent survival across Pi Roam reloads, or multi-host reachability, run it as a standalone service speaking standard HTTP/WS (or WebTransport/WebRTC) over authenticated ingress—never cross-component Unix sockets.
3. **Deferred generic TS bridge (build when needed):** Do not pre-build a generic service bridge upfront. Once multiple standalone services repeat the same discovery, credential-scoped tool registration, or API-wiring boilerplate, extract one reusable zero-dep TS bridge (final name TBD) that exposes native Pi Roam UI/tools without iframes.

## Revisit When

- Multiple standalone services are active and share enough repetitive registration/tool boilerplate to justify extracting the generic bridge.
- A WASM module hits runtime or host-capability limits that require moving it out-of-process.

## Trade-offs

| Dimension | WASM-First + Native TS UI + Deferred Bridge (Proposed) | Eager Generic Bridge + Iframes | All-TS Monolith |
| :--- | :--- | :--- | :--- |
| UI cohesion | Unified native Pi Roam UI; zero iframes | Iframe UX & cross-origin friction | Unified native UI |
| Polyglot ergonomics | In-process WASM by default; HTTP/WS daemons when needed | Forces every service out-of-process | Locked to JS/TS |
| Upfront complexity | Minimal—extract bridge only when duplication appears | Upfront manifest & bus protocol | Low until native/perf walls hit |
