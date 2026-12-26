# D2: Polyglot Services + Single Generic TS Bridge (`igouss.apps`)

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Pi Roam loads plugin facets in TypeScript, while workspace services span OS supervision, streaming, and standalone tools better written in other languages—and per-service TS wrapper repos create needless boilerplate.

## Decision

Implement each component in the best language for its job, integrated via **one reusable zero-dep TS bridge (`igouss/pi-roam-apps`)**:
1. **Polyglot services:** Serve their own web UI, API, and `GET /.well-known/pi-service.json` manifest over HTTP/WS (or WebTransport/WebRTC) behind Tailscale Serve or sandbox ingress.
2. **Single generic bridge (`igouss.apps`):** Reads configured service URLs, discovers manifests, registers UI entries and RBAC-checked tools using server-side credentials, and mediates a shared `postMessage` bus for sending context to agents.
3. **Dedicated TS plugins only when native Pi/SDK internals require them:** e.g., `igouss.gondolin`, `igouss.relay`, `igouss.accounts`, `igouss.rexweb`.

## Revisit When

- A service needs deep in-process Pi Roam `Things` hooks or custom UI overrides that manifest discovery + `postMessage` cannot express.

## Trade-offs

| Dimension | Generic Bridge + Polyglot Services (Chosen) | Per-Service TS Wrapper Repos | All-TS Plugins |
| :--- | :--- | :--- | :--- |
| Adding a polyglot app | Zero TS code; declarative Nix config | New TS repo per app | Forced into Node/React |
| Reload & multi-host resilience | Services survive Pi Roam reloads across hosts/VMs | Same daemon benefit, more TS glue | Tied to Node process |
| Agent context bus | One shared `postMessage` contract | Duplicated per adapter | Tight React coupling |
