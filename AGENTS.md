# Agent Instructions — `igouss/pi-roam-workspace`

Read [`ARCHITECTURE.md`](ARCHITECTURE.md), [`spec/README.md`](spec/README.md), and `~/igouss/architecture/{ARCHITECTURE,SPEC}.md` before making changes.

## Reference Sources (Never Guess APIs)

- **Sibling repos:** `~/igouss/{architecture,devbox-nix,pi-roam-gondolin,pi-roam-tailscale-auth}`
- **Upstream:** `~/.pi/agent/repos/{pi/apps/roam,gondolin}` (or `earendil-works/{pi,gondolin}` via `gh api`); unmodified community plugins `mitsuhiko/pi-kanban-orchestrator` and `rcarmo/pi-roam-plugins`.

## Working Rules

- **Built-in shell + polyglot services ([`adr:builtin-pi-roam-shell`](docs/adr/builtin-pi-roam-shell.md), [`adr:polyglot-services-and-thin-ts-adapters`](docs/adr/polyglot-services-and-thin-ts-adapters.md)):** Compose through built-in Pi Roam; keep TS minimal (unavoidable native SDK plugins + proposed generic bridge) and build daemons/UIs in the best language for the job.
- **Standard transport ([`adr:polyglot-services-and-thin-ts-adapters`](docs/adr/polyglot-services-and-thin-ts-adapters.md), [`adr:rust-wayland-daemon-over-tailscale`](docs/adr/rust-wayland-daemon-over-tailscale.md)):** Use HTTP/WS (or WebTransport/WebRTC) over Tailscale or sandbox ingress—never Unix sockets across components or Node proxy hops for streaming/UI.
- **Human-judgment & hygiene:** Never mark an ADR `Status: Accepted` or settle an open `q:*` without explicit user approval. Keep docs high-level, refactor cleanly with zero compat shims, and verify `[verify PH<N>]` against upstream before starting `PH<N>`.
