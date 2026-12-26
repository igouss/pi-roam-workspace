# Architecture — Pi Roam Personal Workspace (`igouss.workspace`)

Defines the architectural intent, boundaries, and Pi Roam primitive mapping for `igouss.workspace`. Mechanical rules live in `scripts/check-architecture.mjs`; concrete contracts and pure-core semantics live in `contract.ts`, `contract.web.ts`, and `core/*.ts` (`D10`).

---

## 1. Design Philosophy

`igouss.workspace` is a **standalone Pi Roam App** (`igouss.workspace.app`, `appView` with `extendIntoTitleBar: true`) built directly on Pi Roam's foundational libraries—never a fork of Pi Roam, never a duplicate pane or session engine, and never coupled to a proprietary place kind:

1. **Works on any Pi Roam Place (opt-in):** Opens any standard Pi Roam Place via `Opens with`, the App Switcher, or a Home tile—zero `WorkspacePlace` migration and no `Things.offerDefaultApp` override (`D8`).
2. **Compose native Pi Roam engines:** Use `PaneLayout` (`/v1/web/layout`, persisted in `usePageSlot`), `SessionFrame` (`/v1/web/coding`), `<HostedView>`, `<Settings>`, `FileViewers`, and `KeptTerminals` directly (`D8`).
3. **Unidirectional extension boundaries:** Publish a zero-dep public contract surface (`contract.ts`, `contract.web.ts`) of registries, capability slots, component tokens, and `namedContext`s. Sibling plugins (`igouss.gondolin`, `igouss.wayland-gui`, future `igouss.web-ide`, `igouss.cicd`) contribute inward; `igouss.workspace` never imports them (`D5`, `D6`).
4. **Honest community composition:** Embed unmodified community plugins strictly through the contracts they support—`<HostedView>` for `mitsuhiko.kanbanestrator`, `FileViewers` / `SessionParts` inside `SessionFrame` for `rcarmo.editor` and `rcarmo.webterm`, and `pi.terminals` (`KeptTerminals`) + `igouss.rexweb` for standalone session-less terminals (`D5`).
5. **Tier 0 → Tier 1 discipline:** Pure synchronous `core/` Deciders/resolvers, narrow outbound ports, and in-memory twins; skip Tier 2 outbox/relay/saga ceremony.

---

## 2. Four-Layer Structure

```text
┌────────────────────────────────────────────────────────────────────┐
│ Layer 4: External & Community Integrations (Zero Imports)          │
│   <HostedView> (mitsuhiko.kanbanestrator) ·                        │
│   SessionFrame + SessionParts (rcarmo.editor, rcarmo.webterm) ·    │
│   pi.files / FileViewers · pi.terminals (KeptTerminals) ·          │
│   pi.ssh · igouss.relay · igouss.rexweb                            │
├────────────────────────────────────────────────────────────────────┤
│ Layer 3: Imperative Shell & Composition Root                       │
│   server.ts (Chord server, Secrets, Store, OS/VM adapters)         │
│   web.tsx   (Chord web, React + Elanor thin projections)           │
│   own.ts / own.server.ts (private facet-shared internals)          │
├────────────────────────────────────────────────────────────────────┤
│ Layer 2: Public Contracts, Registries & Swappable Tokens           │
│   contract.ts / contract.web.ts                                    │
│   WorkspaceSurfaces · WorkspacePaneProviders ·                     │
│   WorkspaceStatusItems · WorkspaceLauncherActions ·                │
│   ComponentTokens (SandboxLauncher, WorkspaceShell, WorkspaceRail) │
├────────────────────────────────────────────────────────────────────┤
│ Layer 1: Pure Synchronous Core (core/*.ts)                         │
│   Hostless deterministic Deciders & resolvers (enforced by         │
│   scripts/check-architecture.mjs)                                  │
└────────────────────────────────────────────────────────────────────┘
```

### Surface & Routing Boundaries

- **Surface coexistence & disambiguation:** Multiple surfaces sharing a `capability` coexist in the rail under user preference; duplicate slugs are disambiguated deterministically with a typed warning rather than silently dropped by load order.
- **URL piece routing (`~`-prefixed):** `~settings` keeps Settings inside the shell; `~<slug>[/<inner>]` forwards inner routes verbatim; unregistered slugs render a non-crashing `SurfaceUnavailable` panel; malformed pieces fall back safely to the default surface (`ai`).
- **Multi-pane layout:** Delegated directly to Pi Roam's `PaneLayout` (`parsePaneTree` / `applyPaneEdit` / `usePageSlot`).

---

## 3. Pi Roam Primitive Mapping

| Primitive | Role in `igouss.workspace` |
| :--- | :--- |
| `@earendil-works/chord` | Extension `Registry`, swappable `Components` (`{ replaces: true }`), `namedContext`, push-reactive state, live hot-reload, fingerprinted tables, principals |
| `@earendil-works/pi-roam/v1/web/layout` | `PaneLayout`, `PaneTabBar`, `PaneTab`, splits, tab groups, `extendIntoTitleBar`, mobile chips |
| `@earendil-works/pi-roam/v1/web/coding` | `SessionFrame` + `StartComposer` for the `ai` surface (preserving native `SessionParts`) |
| `@earendil-works/pi-env` | Uniform remote exec, file I/O, `KeptTerminals`, and `ForwardCarriers` across local, Gondolin, Relay, and SSH targets |
| `@earendil-works/pi-durable` | Durable AI sessions, subagent trees, and collaborative texts across restarts and roaming |
| `@earendil-works/pi-codemode` & `pi.secrets` | RBAC-checked agent tools with raw tokens confined to Pi's server-side `Secrets` vault |
| `@earendil-works/elanor-*` & `pi.commands` | Adaptive `Sidebar`/`Drawer`, themes, Shiki, Markdown, and ⌘K `Commands`/`KeyRules` |
| `@earendil-works/pi-schema` | Compiled boundary validation for RPCs, thing inputs, and tool calls |
| Pi Roam Platform | Standard `Places`, `<HostedView>`, `<Settings>`, `Inbox`, `MentionTypes` |

---

## 4. Architecture Decision Records

- [`D1`](docs/adr/D1-react-elanor-over-effect-ui.md) *(Accepted)* — React + Elanor in web facets
- [`D2`](docs/adr/D2-chord-zero-dep-over-effect-runtime.md) *(Accepted)* — Zero-dep strict TS + Chord
- [`D3`](docs/adr/D3-flat-plugin-layout-with-core-purity-gate.md) *(Accepted)* — Flat plugin layout + pure `core/`
- [`D4`](docs/adr/D4-pi-roam-things-and-vault-storage.md) *(Accepted)* — Pi Roam `Things`, `Store`, and `Secrets` storage
- [`D5`](docs/adr/D5-community-plugins-behind-surface-acls.md) *(Accepted)* — Unmodified community plugins via native contracts
- [`D6`](docs/adr/D6-separate-repos-per-component.md) *(Accepted)* — Separate repos with unidirectional public contract exports
- [`D7`](docs/adr/D7-headless-hyprland-wayvnc-to-webcodecs.md) *(Proposed)* — Headless Wayland + `wayvnc`/noVNC → VA-API WebCodecs
- [`D8`](docs/adr/D8-standalone-workspace-app-on-pi-roam-primitives.md) *(Accepted)* — Standalone `WorkspaceApp` on standard Places & `PaneLayout`
- [`D9`](docs/adr/D9-specs-and-adrs-are-falsifiable-assumptions.md) *(Accepted)* — Specs and ADRs are falsifiable working assumptions
- [`D10`](docs/adr/D10-code-is-single-source-of-truth.md) *(Accepted)* — Code is the single source of truth; do not document what can be derived from code
