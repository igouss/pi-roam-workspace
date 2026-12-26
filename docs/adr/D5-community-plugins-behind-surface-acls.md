# D5: Compose Community Plugins Behind `WorkspaceSurfaces` ACL Adapters

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Mature community Pi Roam plugins already solve code editing (`rcarmo.editor`), Kanban agent orchestration (`mitsuhiko/pi-kanban-orchestrator`), journaling (`superdao.journal`), and enhanced Ghostty terminals (`rcarmo.webterm`). Reimplementing or forking them creates heavy maintenance drag and delays delivery, while future components (Web IDE, CI/CD) will supersede or join them.

## Decision

Adopt community plugins unmodified (pinned & packaged declaratively in `igouss/devbox-nix`) and isolate each behind a thin Anti-Corruption Layer (ACL) surface adapter in `igouss.workspace` that talks only through Pi Roam's public `<HostedView>`, thing-kind, `FileViewers`, and `pi.environments.machine` contracts. Any surface can later be replaced via `WorkspaceSurfaces` (`replaces`) or `componentOf(..., { replaces: true })`.

## Trade-offs

| Dimension | Unmodified Community Plugins + ACL (Chosen) | Fork or Rewrite Everything |
| :--- | :--- | :--- |
| Time to usable personal workspace | Fast; benefits immediately from community expertise | Months of duplicate editor/Kanban/journal work |
| Upstream upgrades & swap velocity | Pin bump in `devbox-nix` or drop-in `replaces` plugin | Ongoing rebase conflicts or full maintenance burden |
| Architecture uniformity | Community code doesn't follow `igouss/architecture` internally; contained strictly behind ACL + `pi-plugins-live-smoke` | Full internal control over every line |
| Graceful degradation | Built into `WorkspaceApp` (`SurfaceUnavailable`) if any community plugin is disabled | N/A |
