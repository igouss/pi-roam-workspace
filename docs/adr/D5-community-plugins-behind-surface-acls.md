# D5: Compose Community Plugins Honestly Through Their Native Pi Roam Contracts

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Mature community Pi Roam plugins already solve code editing (`rcarmo.editor`), Kanban agent orchestration (`mitsuhiko.kanbanestrator`), and enhanced session Ghostty terminals (`rcarmo.webterm`). Inspecting upstream manifests and web facets shows important capability boundaries: `rcarmo.editor` and `rcarmo.webterm` require `pi.sessions`/`pi.coding` (`useSessionTabs()`) and register `FileViewers` / `SessionParts` rather than standalone workspace apps; `mitsuhiko.kanbanestrator` exposes a `BoardKind` `thingPage` and `BoardApp`; and `superdao.journal` hardcodes user/vault config in `profile.ts` (so we explicitly skip `superdao.journal` rather than maintaining a Nix source-patching workaround, leaving the `journal` capability open for a clean native Pi Roam journal later).

## Decision

Adopt community plugins unmodified (pinned & packaged declaratively in `igouss/devbox-nix`) and compose each **strictly through the Pi Roam contracts it actually implements**, with zero source imports of community plugins inside `igouss.workspace` and zero source-patching workarounds:
- **`mitsuhiko.kanbanestrator`:** Hosted via `<HostedView>` on workspace things of kind `"mitsuhiko.kanbanestrator.board"`.
- **`rcarmo.editor`:** Used natively via `pi.files` (`FilesPane` + `FilePane` + `FileViewers` `Edit` tab) in the `code` surface, and via `SessionParts` inside `SessionFrame` in the `ai` surface.
- **`rcarmo.webterm`:** Used natively as a `SessionParts` side-pane inside `SessionFrame` (`ai` surface). Standalone session-less terminals in the `terminals` surface use Pi Roam's native `pi.terminals` (`KeptTerminals`) and `igouss.rexweb` directly over `pi.environments.machine`—never shimming `rcarmo.webterm` outside a session.
- **Journaling (deferred):** Skip `superdao.journal`; reserve `capability: "journal"` in `WorkspaceSurfaces` so a native Pi Roam journal plugin drops in cleanly later.

## Revisit When

- Any adopted community plugin (`rcarmo.editor`, `rcarmo.webterm`, `mitsuhiko.kanbanestrator`) breaks against a pinned `pi-suite` bump, stops being maintained, or starts requiring source-patching workarounds.
- A first-party replacement (e.g., `igouss.web-ide` or a native journal) offers strictly cleaner Pi Roam integration than wrapping the community plugin.

## Trade-offs

| Dimension | Native-Contract Composition (Chosen) | Shimming Session-Only Plugins as Standalone Surfaces | Fork or Rewrite Everything |
| :--- | :--- | :--- | :--- |
| Upstream compatibility & zero forks | 100% unmodified upstream pins; zero brittle shims against `useSessionTabs()` | Breaks whenever upstream changes session pane assumptions | Ongoing rebase conflicts or months of duplicate work |
| Isolation & graceful degradation | Zero cross-plugin imports; missing/disabled plugins degrade cleanly to `SurfaceUnavailable` or built-in viewers (`INV-WSP-3`) | Requires synthetic hidden sessions or private imports | Full internal control over every line |
| Future replacement (`Web IDE`, first-party Journal) | New plugins register alongside or as user-preferred capability providers with zero edits to `igouss.workspace` | Tightly coupled adapter shims become instant legacy | N/A |
