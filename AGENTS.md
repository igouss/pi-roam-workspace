# Agent Instructions — `igouss/pi-roam-workspace`

Read [`ARCHITECTURE.md`](ARCHITECTURE.md), [`spec/README.md`](spec/README.md), and `~/igouss/architecture/{ARCHITECTURE,SPEC}.md` before writing code.

## Reference Sources (Never Guess APIs)

Inspect live sources outside this repo before coding against them:

- **Sibling repos:** `~/igouss/{architecture,devbox-nix,pi-roam-gondolin,pi-roam-rexweb,pi-roam-relay,pi-env-relay,pi-roam-accounts,pi-roam-tailscale-auth}`
- **Upstream Pi Roam & Gondolin:** `~/.pi/agent/repos/{pi/apps/roam,gondolin}` (or `earendil-works/{pi,gondolin}` via `gh api`)
- **Community plugins (unmodified, via Pi Roam contracts):** `mitsuhiko/pi-kanban-orchestrator`, `rcarmo/pi-roam-plugins` (`plugins/editor`, `plugins/webterm`)

## Working Rules

- **Code is the single source of truth ([`D10`](docs/adr/D10-code-is-single-source-of-truth.md)):** Do not document what can be derived from code, configs, `justfile`, or scripts; keep docs strictly to intent, architecture, and decisions not expressed in code.
- **Avoid regexes ([`D11`](docs/adr/D11-avoid-regex-use-proper-parsers.md)):** Use real parsers/ASTs, compilers/linters, and plain string primitives instead of regexes; reserve regexes strictly for flat, linear-time lexical tokens.
- **Specs and ADRs are falsifiable ([`D9`](docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md)):** Never write shims or workarounds for a flawed spec or ADR. Verify ground truth and fix the spec, ADR, or fitness check at the source.
- **Tier 0 → Tier 1 scope:** Keep Functional Core / Imperative Shell with narrow ports and in-memory twins; skip Tier 2 outbox/relay/saga ceremony.
- **Verify external claims first:** Before starting phase `PH<N>`, verify every `[verify PH<N>]` item in `spec/` against live upstream code and record findings.
- **Stop and ask:** Never silently settle an open `Q*` question in [`spec/README.md`](spec/README.md) or add a runtime npm dependency.
- **Slice order & verification:** Work through [`spec/README.md`](spec/README.md#5-vertical-slices) in order (`S0` → `S12`) and run `just gate` before finishing. Mechanical rules live in `scripts/check-architecture.mjs`, `scripts/check-hygiene.mjs`, `biome.json`, and `~/igouss/devbox-nix/modules/pi-plugins/framework.nix`.
