# Agent Instructions — `igouss/pi-roam-workspace`

Read [`ARCHITECTURE.md`](ARCHITECTURE.md), [`spec/README.md`](spec/README.md), and `~/igouss/architecture/{ARCHITECTURE,SPEC}.md` before making changes.

## Reference Sources (Never Guess APIs)

- **Sibling repos:** `~/igouss/{architecture,devbox-nix,pi-roam-gondolin,pi-roam-rexweb,pi-roam-relay,pi-env-relay,pi-roam-accounts,pi-roam-tailscale-auth}`
- **Upstream:** `~/.pi/agent/repos/{pi/apps/roam,gondolin}` (or `earendil-works/{pi,gondolin}` via `gh api`); unmodified community plugins `mitsuhiko/pi-kanban-orchestrator` and `rcarmo/pi-roam-plugins`.

## Working Rules

- **Built-in shell + polyglot services ([`adr:builtin-pi-roam-and-polyglot-uis`](docs/adr/builtin-pi-roam-and-polyglot-uis.md), [`adr:polyglot-services-and-thin-ts-adapters`](docs/adr/polyglot-services-and-thin-ts-adapters.md), [`adr:builtin-pi-roam-shell`](docs/adr/builtin-pi-roam-shell.md)):** Compose through built-in Pi Roam; keep TS minimal (generic bridge + unavoidable native SDK plugins) and build daemons/UIs in the best language for the job.
- **Standard transport ([`adr:polyglot-services-and-thin-ts-adapters`](docs/adr/polyglot-services-and-thin-ts-adapters.md), [`adr:rust-wayland-daemon-over-tailscale`](docs/adr/rust-wayland-daemon-over-tailscale.md)):** Use HTTP/WS (or WebTransport/WebRTC) over Tailscale or sandbox ingress—never Unix sockets across components or Node proxy hops for streaming/UI.
- **Human-judgment & hygiene ([`adr:specs-and-adrs-are-falsifiable-assumptions`](docs/adr/specs-and-adrs-are-falsifiable-assumptions.md), [`adr:code-is-single-source-of-truth`](docs/adr/code-is-single-source-of-truth.md), [`adr:test-behavior-via-small-public-api`](docs/adr/test-behavior-via-small-public-api.md)):** Never mark an ADR `Status: Accepted` or settle an open `q:*` without explicit user approval. Keep docs high-level, refactor cleanly with zero compat shims, verify `[verify PH<N>]` against upstream before starting `PH<N>`, and run `just gate`.
