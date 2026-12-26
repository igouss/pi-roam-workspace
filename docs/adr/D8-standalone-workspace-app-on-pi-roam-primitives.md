# D8: Standalone `WorkspaceApp` Built Directly on Pi Roam Foundational Primitives (`PaneLayout`, `SessionFrame`, Standard Places)

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** The Personal Workspace needs a unified, purpose-built standalone workbench experience (`igouss.workspace.app`) spanning AI coding in Gondolin sandboxes, code editing, Kanban orchestration, journaling, multi-host terminals, and Wayland GUI apps—rather than living as incremental rail buttons bolted onto `pi.coding`. At the same time, Pi Roam already ships battle-tested foundational primitives (`appView`, `PaneLayout`, `parsePaneTree`, `applyPaneEdit`, `usePageSlot`, `SessionFrame`, `StartComposer`, `HostedView`, `Settings`, `FilesPane`, `KeptTerminals`, and `Places` with `Opens with`). Building a custom split-pane engine (`core/split-layout.ts`) or requiring a proprietary `WorkspacePlace` thing kind would immediately create early legacy.

## Decision

Build `igouss.workspace.app` as a **standalone Pi Roam `appView`** (`extendIntoTitleBar: true`, `settingsPiece: { kind: "settings" }`), while composing Pi Roam's foundational libraries directly instead of duplicating them:
1. **No proprietary `WorkspacePlace` kind:** `WorkspaceApp` operates on **any** standard Pi Roam Place via `Opens with`, the App Switcher, or a `HomeParts` tile (opt-in, without overriding `DefaultApp`)—zero migration required for existing places.
2. **Adopt Pi Roam's `PaneLayout` (`/v1/web/layout`):** All multi-pane splits, tab groups, drag-to-reorder, title-bar integration, and phone chip layouts delegate to `PaneLayout` + `usePageSlot` (`parsePaneTree` / `applyPaneEdit`) rather than a custom 2-pane `SplitLayout` Decider.
3. **Adopt Pi Roam's `SessionFrame` (`/v1/web/coding`):** The `ai` surface renders active AI sessions via `SessionFrame`, so every `SessionParts` plugin (`rcarmo.editor`, `rcarmo.webterm`, `igouss.rexweb`, `igouss.wayland-gui`) works natively inside session panes with zero shims.
4. **Explicit `place` vs. `global` surface scopes & coexisting capabilities:** Surfaces declare `scope: "place" | "global"`, namespaced IDs (`<plugin>.<short>`), URL slugs, and optional shared `capability` roles so multiple providers (e.g., `rcarmo.editor` and a future Web IDE) coexist cleanly under user preference rather than destructive `replaces` chains.

## Revisit When

- `PaneLayout` or `SessionFrame` proves unable to host a required standalone workspace workflow without brittle DOM/context shims—either propose an upstream Pi Roam token/hook improvement or revise the affected surface design.
- Maintaining the standalone `WorkspaceApp` chrome duplicates too much of `pi.coding` without commensurate UX gain.

## Trade-offs

| Dimension | Standalone `WorkspaceApp` on Pi Roam Primitives (Chosen) | Extending `pi.coding` Directly | Standalone App with Custom Split Engine & `WorkspacePlace` |
| :--- | :--- | :--- | :--- |
| Custom workbench UX & information architecture | Full control over persistent section rail (`work`/`build`/`infra`), unified launcher, and future surfaces (Web IDE, CI/CD) | Constrained to `pi.coding`'s session-tree rail model | Full control, but high upfront complexity |
| Maintenance & platform leverage | Reuses `PaneLayout`, `SessionFrame`, `HostedView`, `Settings`, and standard `Places`; inherits upstream layout/session upgrades | Maximum reuse, minimal shell code | Permanent tax maintaining custom splits, session chrome, and place migrations |
| Community plugin compatibility | `SessionParts` (`rcarmo.editor`, `rcarmo.webterm`) work inside `SessionFrame`; `<HostedView>` works for `BoardKind` | All `pi.coding` extensions work natively | Breaks `rcarmo.editor` / `rcarmo.webterm` or requires fragile shims |
| Existing place adoption | Works immediately on any existing Pi Roam place via `Opens with` / Home tile | Works immediately on every place | Forces creating/migrating into proprietary `WorkspacePlace` things |
