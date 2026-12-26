# Agent Instructions — `igouss/pi-roam-workspace`

Read [`ARCHITECTURE.md`](ARCHITECTURE.md), [`spec/README.md`](spec/README.md), and `~/igouss/architecture/{ARCHITECTURE,SPEC}.md` before making changes.

## Reference Sources (Never Guess APIs)

- **Sibling repos:** `~/igouss/{architecture,devbox-nix,pi-roam-gondolin,pi-roam-rexweb,pi-roam-relay,pi-env-relay,pi-roam-accounts,pi-roam-tailscale-auth}`
- **Upstream Pi Roam & Gondolin:** `~/.pi/agent/repos/{pi/apps/roam,gondolin}` (or `earendil-works/{pi,gondolin}` via `gh api`)
- **Community plugins (unmodified):** `mitsuhiko/pi-kanban-orchestrator`, `rcarmo/pi-roam-plugins` (`plugins/editor`, `plugins/webterm`)

## Working Rules

- **Built-in Pi Roam shell + polyglot services ([`D1`](docs/adr/D1-builtin-pi-roam-and-polyglot-uis.md), [`D2`](docs/adr/D2-polyglot-services-and-thin-ts-adapters.md), [`D8`](docs/adr/D8-builtin-pi-roam-shell.md)):** Compose through built-in `pi.coding` + `Home` + App Switcher + ⌘K. Keep React/TS to thin ~60–100-LOC adapters and native Pi/Gondolin SDK plugins; build OS daemons, streaming, and standalone UIs in the best language for the task (defaulting to Rust per `profiles/RUST.md`).
- **Standard transport ([`D2`](docs/adr/D2-polyglot-services-and-thin-ts-adapters.md), [`D7`](docs/adr/D7-rust-wayland-daemon-over-tailscale.md)):** Use HTTP/WS (or WebTransport/WebRTC) over Tailscale `svc:<name>` or `pi-env`/Gondolin ingress—never Unix sockets as an external cross-component transport and no Node proxy hops for streaming/UI.
- **Human-judgment rules ([`D9`](docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md), [`D10`](docs/adr/D10-code-is-single-source-of-truth.md), [`D12`](docs/adr/D12-test-behavior-via-small-public-api.md)):** Never mark an ADR `Status: Accepted` or settle an open `Q*` without explicit user approval. Refactor cleanly with zero compat shims, keep public APIs small with few behavior-only tests, verify `[verify PH<N>]` items against live upstream code before starting `PH<N>`, and run `just gate` before finishing.
