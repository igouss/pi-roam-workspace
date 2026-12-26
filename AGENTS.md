# Agent Instructions — `igouss/pi-roam-workspace`

Read [`ARCHITECTURE.md`](ARCHITECTURE.md), [`spec/README.md`](spec/README.md), and `~/igouss/architecture/{ARCHITECTURE,SPEC}.md` before making changes.

## Reference Sources (Never Guess APIs)

- **Sibling repos:** `~/igouss/{architecture,devbox-nix,pi-roam-gondolin,pi-roam-rexweb,pi-roam-relay,pi-env-relay,pi-roam-accounts,pi-roam-tailscale-auth}`
- **Upstream:** `~/.pi/agent/repos/{pi/apps/roam,gondolin}` (or `earendil-works/{pi,gondolin}` via `gh api`); unmodified community plugins `mitsuhiko/pi-kanban-orchestrator` and `rcarmo/pi-roam-plugins`.

## Working Rules

- **Built-in shell + polyglot services ([`D1`](docs/adr/D1-builtin-pi-roam-and-polyglot-uis.md), [`D2`](docs/adr/D2-polyglot-services-and-thin-ts-adapters.md), [`D8`](docs/adr/D8-builtin-pi-roam-shell.md)):** Compose through built-in Pi Roam; keep TS minimal (generic bridge + unavoidable native SDK plugins) and build daemons/UIs in the best language for the job.
- **Standard transport ([`D2`](docs/adr/D2-polyglot-services-and-thin-ts-adapters.md), [`D7`](docs/adr/D7-rust-wayland-daemon-over-tailscale.md)):** Use HTTP/WS (or WebTransport/WebRTC) over Tailscale or sandbox ingress—never Unix sockets across components or Node proxy hops for streaming/UI.
- **Human-judgment & hygiene ([`D9`](docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md), [`D10`](docs/adr/D10-code-is-single-source-of-truth.md), [`D12`](docs/adr/D12-test-behavior-via-small-public-api.md)):** Never mark an ADR `Status: Accepted` or settle an open `Q*` without explicit user approval. Keep docs high-level (`F7.9`), refactor cleanly with zero compat shims, verify `[verify PH<N>]` against upstream before starting `PH<N>`, and run `just gate`.
