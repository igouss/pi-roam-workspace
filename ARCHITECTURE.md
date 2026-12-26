# Architecture — Pi Roam Personal Workspace (`igouss.workspace`)

This document defines the architecture of `igouss.workspace`, how it builds a **standalone workspace application** on top of Pi Roam and its foundational `@earendil-works/*` libraries, how it aligns with [`igouss/architecture`](https://github.com/igouss/architecture), and where it deliberately adapts to the Pi Roam plugin host (recorded in [`docs/adr/`](docs/adr/)).

---

## 1. Design Philosophy: Standalone App, Native Primitives, Zero Early Legacy

The Personal Workspace is a **standalone Pi Roam App** (`igouss.workspace.app`, `appView` with `extendIntoTitleBar: true`) built directly on Pi Roam's foundational libraries—never a fork of Pi Roam, never a duplicate of Pi Roam's pane or session engines, and never coupled to a proprietary place kind:

1. **Works on any Pi Roam Place:** `WorkspaceApp` opens any standard Pi Roam place via `Opens with`, the App Switcher, a Home tile, or `DefaultApp`—zero mandatory `WorkspacePlace` migration (`D8`).
2. **Reuse Pi Roam's foundational engines:** Compose Pi Roam's native `PaneLayout` (`/v1/web/layout`, splits + tab groups + mobile chips + `usePageSlot`), `SessionFrame` (`/v1/web/coding`, full AI session with native `SessionParts`), `<HostedView>`, `<Settings>`, `FileViewers`, and `KeptTerminals` directly rather than building parallel layout or session engines (`D8`).
3. **Unidirectional extension boundaries:** `igouss.workspace` publishes a tiny, zero-dep contract surface (`contract.ts`, `contract.web.ts`) of **namespaced registries, capability slots, component tokens, and `namedContext`s**. First-party plugins (`igouss.gondolin`, `igouss.wayland-gui`, future `igouss.web-ide`, `igouss.cicd`) contribute *into* those tokens/registries; `igouss.workspace` **never** imports concrete UI components or internal files of any sibling or community plugin (`D5`, `D6`).
4. **Community plugins adopted unmodified, honestly:** Only embed community plugins through the contracts they actually support—`<HostedView>` for `thingPage` kinds (`mitsuhiko.kanbanestrator`, `superdao.journal`), `FileViewers` / `SessionParts` inside `SessionFrame` for `rcarmo.editor` and `rcarmo.webterm`, and native `pi.terminals` / `KeptTerminals` + `igouss.rexweb` for standalone session-less terminals (`D5`).
5. **Hill-Climb Under Guard + Fitness Functions:** Start at Tier 0/1 (pure synchronous `core/` + thin shell + in-memory twins). Every architectural law is enforced mechanically by `scripts/check-architecture.mjs` with negative fixtures (`F7.4`).

---

## 2. Four-Layer Internal Structure

Every first-party plugin in this workspace follows four strict layers:

```text
┌────────────────────────────────────────────────────────────────────┐
│ Layer 4: External & Community Plugin Integrations (Zero Imports)   │
│   <HostedView> (mitsuhiko.kanbanestrator, superdao.journal) ·      │
│   SessionFrame + SessionParts (rcarmo.editor, rcarmo.webterm) ·    │
│   pi.files / FileViewers · pi.terminals (KeptTerminals) ·          │
│   pi.ssh · igouss.relay · igouss.rexweb                            │
├────────────────────────────────────────────────────────────────────┤
│ Layer 3: Imperative Shell & Composition Root                       │
│   server.ts  (Chord server facet, Secrets, Store, OS/VM adapters)  │
│   web.tsx    (Chord web facet, React + Elanor thin projections)    │
│   own.ts / own.server.ts  (private facet-shared internals)         │
├────────────────────────────────────────────────────────────────────┤
│ Layer 2: Public Contracts, Tokens & Extension Registries           │
│   contract.ts / contract.web.ts  (data, schemas, tokens ONLY;      │
│     never concrete UI, never createContext, never re-exporting     │
│     contract.ts from contract.web.ts)                              │
│   WorkspaceSurfaces · WorkspacePaneProviders ·                     │
│   WorkspaceStatusItems · WorkspaceLauncherActions ·                │
│   ComponentTokens (SandboxLauncher, WorkspaceShell, WorkspaceRail) │
├────────────────────────────────────────────────────────────────────┤
│ Layer 1: Pure Synchronous Core  (core/*.ts)                        │
│   100% hostless, deterministic TS Deciders & resolvers:            │
│   surface-registry.ts · workspace-route.ts ·                       │
│   fork-plan.ts (gondolin) · gui-session.ts (wayland-gui)           │
│   Mechanically gated by scripts/check-architecture.mjs             │
└────────────────────────────────────────────────────────────────────┘
```

### Layer 1: Pure Core Rules (`core/*.ts`)
- Strictly synchronous ESM TypeScript with **zero external imports** (no `node:*`, no bare Node builtins like `"fs"`, no `react`, no `@earendil-works/*` runtime or type imports).
- **Forbidden inside `core/`:** `async`/`await`/`Promise`, ambient globals (`process`, `globalThis`, `fetch`, `window`, `document`, `Date`, `Math.random`, `console`, `setTimeout`/`setInterval`, `performance.now`), `@ts-ignore`/`@ts-expect-error`/`@ts-nocheck`, and explicit `any`.
- Models lifecycles as discriminated-union sum types (`initial`, `decide`, `apply`, `evolve`) so invalid states are unrepresentable, with zero adapter/transport implementation literals leaking into domain types.
- Tested directly in milliseconds under `node --test` using pure story tests and property invariants.

### Layer 2: Public Contract & Surface Registry Model (`contract.web.ts`)

Following Pi Roam's contract rules (`apps/roam/docs/plugins.md`), `contract.ts` and `contract.web.ts` contain **only** data schemas, namespaced IDs, Chord registries, component tokens, and `namedContext`s (never React `createContext`, never concrete component implementations, and `contract.web.ts` never re-exports `./contract.ts`).

```ts
export type SurfaceSection = "work" | "build" | "infra";
export type SurfaceScope = "place" | "global";
export type SurfaceCapability = "ai" | "code" | "kanban" | "journal" | "terminals" | "gui" | "ci";

export type WorkspaceSurface = {
  readonly id: NamespacedSurfaceId;          // "<plugin>.<short>", e.g. "igouss.workspace.ai", "igouss.web-ide.ide"
  readonly slug: SurfaceSlug;                // URL route slug "[a-z0-9-]+", e.g. "ai", "code", "ide", "gui"
  readonly capability?: SurfaceCapability;   // Optional shared role (e.g. "code") so multiple providers can coexist
  readonly scope: SurfaceScope;              // "place" (follows active place) | "global" (user/host-wide)
  readonly section: SurfaceSection;
  readonly order: number;
  readonly title: Message;
  readonly icon: ComponentType;
  readonly badge?: ComponentType<{ readonly workspace: WorkspaceId | null }>;
  readonly component: ComponentType<WorkspaceSurfaceProps>;
  readonly route?: RouteShape<unknown>;      // Optional inner piece route under ~<slug>/...
};

export type WorkspacePaneProvider = {
  readonly id: NamespacedPaneId;             // "<plugin>.<short>", e.g. "igouss.wayland-gui.preview"
  readonly title: Message;
  readonly icon: ComponentType;
  readonly component: ComponentType<WorkspacePaneProps>;
};

export type WorkspaceStatusItem = {
  readonly id: NamespacedStatusId;           // "<plugin>.<short>"
  readonly order: number;
  readonly placement: "rail-footer" | "header";
  readonly component: ComponentType<{ readonly workspace: WorkspaceId | null }>;
};

export type WorkspaceLauncherAction = {
  readonly id: NamespacedActionId;           // "<plugin>.<short>"
  readonly group: SurfaceSection;
  readonly title: Message;
  readonly icon: ComponentType;
  readonly shortcut?: string;
  readonly run: (ctx: WorkspaceActionContext) => void;
};
```

In addition, `contract.web.ts` exports swappable Chord `ComponentToken`s (`WorkspaceShell`, `WorkspaceRail`, `SandboxLauncherToken`, `CodeSurface`, `TerminalSurface`) so downstream plugins contribute implementations via `componentOf(Token, Impl, { replaces: true })` without `igouss.workspace` ever importing them.

#### Surface Resolution Rules (Pure Core: `core/surface-registry.ts`)
1. Collect all registered `WorkspaceSurface` descriptors from `WorkspaceSurfaces`.
2. **Strict namespaced identity:** Every `id` must match `<plugin>.<short>` (kebab-case) and `slug` must match `[a-z0-9-]+` (reserved slugs: `settings`). Invalid entries are dropped with a typed `SurfaceResolutionWarning` rather than crashing.
3. **Deterministic slug deduplication:** If two surfaces claim the same `slug`, the first registered surface keeps `<slug>` and the duplicate is assigned a disambiguated fallback slug derived from its namespaced `id` plus a typed `DuplicateSlug` warning—never silently dropping a plugin based on Nix folder sort order.
4. **Capability coexistence & user preference:** Multiple surfaces sharing a `capability` (e.g. lightweight `code` editor and full `ide` Web IDE) coexist cleanly in the rail; user preference (`preferredSurfaceByCapability`) selects which surface handles default capability actions (like "Open File" or the rail's primary capability shortcut) without forcibly hiding the other.
5. Sort within each `section` (`work` → `build` → `infra`) by `(order, id)`.
6. If a URL requests `~<slug>` for an uninstalled/disabled surface, render a non-crashing **Surface Unavailable** notice naming `<slug>` and offering a one-click return to the default surface (`ai`).

#### URL Routing & Layout Contract (`core/workspace-route.ts` + Pi Roam `PaneLayout`)
- App piece format (owned by `WorkspaceApp` via Pi Roam `RouteShape`, prefixed with `~` per `apps.md`):
  - `~settings` → Workspace Settings face (`<Settings target={focus} />`), keeping Settings inside the app (`settingsPiece`).
  - `~<slug>` or `~<slug>/<inner-piece>` → Active surface with its inner route piece forwarded verbatim.
  - Empty piece → Default surface (`ai`).
- `parseWorkspacePiece` is a strict trust boundary: malformed segments return `undefined` (never throw) and fall back safely to the default surface.
- **Multi-pane splits & tabs use Pi Roam's native `PaneLayout` (`/v1/web/layout`)** persisted in a `usePageSlot` (`parsePaneTree` / `applyPaneEdit`), supporting arbitrary desktop splits, tab groups, `extendIntoTitleBar`, and mobile chips—zero custom `SplitLayout` reimplementation!

---

## 3. Leveraging Pi Roam & Its Foundational Libraries

| Foundational Library / Primitive | How `igouss.workspace` Uses It |
| :--- | :--- |
| **`@earendil-works/chord`** | Powers extension registries (`Registry`), swappable `Components` (`{ replaces: true }`), `namedContext`, push-reactive state (`self.derive`, `useHeld`), live plugin hot-reload (`pi-roam apply`), fingerprinted `table` + `evolveTable` storage, and unified principals (`person` / `worker` / `server`). |
| **`@earendil-works/pi-roam/v1/web/layout`** | Supplies `PaneLayout`, `parsePaneTree`, `applyPaneEdit`, `PaneTabBar`, and `PaneTab` for splits, tab groups, drag-to-reorder, `extendIntoTitleBar`, and mobile chip navigation. |
| **`@earendil-works/pi-roam/v1/web/coding`** | Supplies `SessionFrame` ("a whole session for another app's pane") and `StartComposer` so the `ai` surface embeds full Pi Roam sessions where `SessionParts` (`rcarmo.editor`, `rcarmo.webterm`, `igouss.rexweb`, `igouss.wayland-gui`) work natively. |
| **`@earendil-works/pi-env`** | Provides uniform remote execution, file I/O, `KeptTerminals`, and `ForwardCarriers` (`pi.ports`) across `This device`, Gondolin micro-VMs (`igouss.gondolin`), Tailscale Relay VMs (`igouss.relay`), and SSH hosts (`pi.ssh`). |
| **`@earendil-works/pi-durable`** | Backs durable AI sessions, subagent trees, and collaborative texts across restarts and desktop↔phone roaming. |
| **`@earendil-works/pi-codemode` & `pi.secrets`** | Confines agent workspace actions to typed RBAC-checked tools while keeping raw tokens strictly inside Pi's `Secrets` vault (never exposed to browser or guest). |
| **`@earendil-works/elanor-*` & `pi.commands`** | Supplies adaptive `Sidebar` (desktop) + `keepMounted` `Drawer` (mobile), 56 Pi Roam themes, Shiki highlighting, Markdown rendering, and unified ⌘K command dispatch (`Commands`, `KeyRules`). |
| **`@earendil-works/pi-schema`** | Eval-free compiled boundary validation (`obj`, `union`, `oneOf`, bounded `str`/`arr`/`int`) for every RPC, thing input, and tool call. |
| **Pi Roam Platform (`Places`, `HostedView`, `Settings`, `Inbox`, `Mentions`)** | Works on any standard Pi Roam Place (`Opens with` / Home tile / App Switcher); `<HostedView>` embeds `mitsuhiko.kanbanestrator` and `superdao.journal` with zero imports or forks; `Inbox` centralizes approvals; `MentionTypes` supports `@`-mentioning sandboxes, cards, and GUI screenshots. |

---

## 4. Alignment & Deliberate Decisions (`docs/adr/`)

### What Follows `igouss/architecture` Directly
- **Tier 0→1 discipline** (no premature Tier 2 distributed ceremony).
- **Functional Core / Imperative Shell** with synchronous Decider modules and sum-type lifecycles (`core/`).
- **Failure Taxonomy** (boundary parse vs. domain `Rejection` vs. typed outbound port failure).
- **Ports & in-memory twins** for fast offline story & property tests.
- **Mechanical fitness functions** (`scripts/check-architecture.mjs` with negative fixtures under `test/fixtures/architecture/`, strict `tsc`, Biome `--error-on-warnings`, `devbox-nix` `framework.nix` eval + live-smoke gates, test `/** covers: ... */` traceability).

### Architecture Decision Records (`docs/adr/`)
- **[`D1`](docs/adr/D1-react-elanor-over-effect-ui.md)** *(Accepted)*: React + Elanor inside Pi Roam web facets.
- **[`D2`](docs/adr/D2-chord-zero-dep-over-effect-runtime.md)** *(Accepted)*: Zero-dep strict TS + Chord inside plugin facets.
- **[`D3`](docs/adr/D3-flat-plugin-layout-with-core-purity-gate.md)** *(Accepted)*: Flat plugin layout + `core/` purity & fitness gates aligned with `framework.nix`.
- **[`D4`](docs/adr/D4-pi-roam-things-and-vault-storage.md)** *(Accepted)*: Pi Roam `Things`, `Store`, and `Secrets` vault as storage adapters.
- **[`D5`](docs/adr/D5-community-plugins-behind-surface-acls.md)** *(Accepted)*: Compose community plugins unmodified only through their actual Pi Roam contracts (`<HostedView>`, `FileViewers`, `SessionParts`).
- **[`D6`](docs/adr/D6-separate-repos-per-component.md)** *(Accepted)*: Separate repos with unidirectional dependency flow via a zero-dep contract package/subpath and Chord tokens.
- **[`D7`](docs/adr/D7-headless-hyprland-wayvnc-to-webcodecs.md)** *(Proposed — pending PH4 spike)*: Headless Wayland compositor + `wayvnc`/noVNC in V1 behind `GuiStreamPort` and swappable `GuiCanvasToken`, upgradable to VA-API WebCodecs in V2.
- **[`D8`](docs/adr/D8-standalone-workspace-app-on-pi-roam-primitives.md)** *(Accepted)*: Standalone `WorkspaceApp` (`appView`) built directly on Pi Roam's native `PaneLayout`, `SessionFrame`, and standard Places (no custom `WorkspacePlace` or custom split engine).
- **[`D9`](docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md)** *(Accepted)*: All ADRs and specs are falsifiable working assumptions—fix bad assumptions at the source rather than building workarounds around them.
