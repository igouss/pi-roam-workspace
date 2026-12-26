# Architecture — Pi Roam Personal Workspace (`igouss.workspace`)

This document defines the architecture of `igouss.workspace`, how it leverages Pi Roam and its foundational `@earendil-works/*` libraries, how it aligns with [`igouss/architecture`](https://github.com/igouss/architecture), and where it deliberately adapts to the Pi Roam plugin host (recorded in [`docs/adr/`](docs/adr/)).

---

## 1. Design Philosophy: Composable, Swappable, Zero-Fork

The Personal Workspace is a **standalone Pi Roam App** (`igouss.workspace.app`) that acts as a **thin, solid component shell** over independently maintained components:

1. **Every capability is a replaceable surface or component**, never hard-coded into the shell.
2. **Community plugins are adopted unmodified** (`rcarmo.editor`, `superdao.journal`, `mitsuhiko/pi-kanban-orchestrator`, `rcarmo.webterm`) and isolated behind thin Anti-Corruption Layer (ACL) adapters.
3. **First-party capabilities live in separate GitHub repositories** (`igouss/pi-roam-workspace`, `igouss/pi-roam-gondolin`, `igouss/pi-roam-wayland-gui`, future `igouss/pi-roam-web-ide` and `igouss/pi-roam-cicd`) and are assembled, typechecked, and smoke-tested together in `igouss/devbox-nix`.
4. **Hill-Climb Under Guard:** Start at Tier 0/1 (pure core + thin shell + in-memory twins). Escalate transport/runtime complexity (e.g., `wayvnc` → custom Rust VA-API WebCodecs daemon) only behind stable ports when real measurements justify it.

---

## 2. Four-Layer Internal Structure

Every first-party plugin in this workspace follows four strict layers:

```text
┌────────────────────────────────────────────────────────────────────┐
│ Layer 4: Community & External Plugin ACLs                          │
│   rcarmo.editor · superdao.journal · pi-kanban-orchestrator ·      │
│   pi.terminals / rcarmo.webterm · pi.ssh · igouss.relay · rexweb   │
├────────────────────────────────────────────────────────────────────┤
│ Layer 3: Imperative Shell & Composition Root                       │
│   server.ts (Chord server facet, Secrets, Store, OS/VM adapters)   │
│   web.tsx   (Chord web facet, React + Elanor thin view projections)│
├────────────────────────────────────────────────────────────────────┤
│ Layer 2: Ports, Schemas & Extension Registries                     │
│   contract.ts / contract.web.ts                                    │
│   WorkspaceSurfaces · WorkspacePaneProviders ·                     │
│   WorkspaceStatusItems · WorkspaceLauncherActions ·                │
│   ComponentTokens · Outbound Port Interfaces (+ in-memory twins)   │
├────────────────────────────────────────────────────────────────────┤
│ Layer 1: Pure Synchronous Core  (core/*.ts)                        │
│   Hostless, deterministic TS Deciders & resolvers:                 │
│   surface-registry.ts · workspace-route.ts · split-layout.ts ·     │
│   fork-plan.ts (gondolin) · gui-session.ts (wayland-gui)           │
│   Enforced by scripts/check-core-purity.mjs (F1.1 / F2.9)          │
└────────────────────────────────────────────────────────────────────┘
```

### Layer 1: Pure Core Rules (`core/*.ts`)
- Strictly synchronous ESM TypeScript.
- **Forbidden inside `core/`:** `node:*`, `react`, `@earendil-works/*` runtime APIs, `async`/`await`/`Promise`, `process`, `fetch`, `window`, `document`, `Date.now`, `Math.random`, `console.*`.
- Models lifecycles as discriminated-union sum types (`initial`, `decide`, `apply`, `evolve`) so invalid states are unrepresentable.
- Tested directly in milliseconds under `node --test` using pure story tests and property invariants.

### Layer 2: The Component & Surface Registry Model (`contract.web.ts`)

`igouss.workspace` exposes five Chord-native extension contracts so any plugin can extend or replace workspace capabilities without touching `igouss.workspace`:

```ts
export type SurfaceSection = "work" | "build" | "infra";

export type WorkspaceSurface = {
  readonly id: SurfaceId;                    // e.g. "ai", "code", "kanban", "journal", "terminals", "gui", "ide", "ci"
  readonly section: SurfaceSection;
  readonly order: number;
  readonly title: Message;
  readonly icon: ComponentType;
  readonly badge?: ComponentType<{ readonly workspace: WorkspaceId }>;
  readonly component: ComponentType<WorkspaceSurfaceProps>;
  readonly route?: RouteShape<unknown>;      // Optional inner piece route under ~<id>/...
  readonly replaces?: SurfaceId;             // Cleanly supersedes another surface (e.g. Web IDE replacing "code")
};

export type WorkspacePaneProvider = {
  readonly id: string;                       // e.g. "ai-sidecar", "editor", "terminal", "rexweb", "gui-preview", "ci-logs"
  readonly title: Message;
  readonly icon: ComponentType;
  readonly component: ComponentType<WorkspacePaneProps>;
};

export type WorkspaceStatusItem = {
  readonly id: string;
  readonly order: number;
  readonly placement: "rail-footer" | "header";
  readonly component: ComponentType<{ readonly workspace: WorkspaceId }>;
};

export type WorkspaceLauncherAction = {
  readonly id: string;
  readonly group: SurfaceSection;
  readonly title: Message;
  readonly icon: ComponentType;
  readonly shortcut?: string;
  readonly run: (ctx: WorkspaceActionContext) => void;
};
```

In addition, `igouss.workspace` exports swappable Chord `ComponentToken`s (`WorkspaceShell`, `WorkspaceRail`, `WorkspaceSplitHost`, `SandboxStartPicker`, `CodeSurface`, `TerminalSurface`, `GuiSurface`) so downstream plugins can override any renderer using Pi Roam's standard `componentOf(Token, Replacement, { replaces: true })`.

#### Surface Resolution Rules (Pure Core: `core/surface-registry.ts`)
1. Collect all registered `WorkspaceSurface` entries from the `WorkspaceSurfaces` registry.
2. Apply `replaces`: if surface `B` specifies `replaces: A`, `B` takes `A`'s slot (preserving deterministic tie-breaking by plugin registration order if multiple replacements target `A`, and emitting a diagnostic warning instead of crashing).
3. Sort within each `section` (`work` → `build` → `infra`) by `(order, id)`.
4. If a URL requests `~<id>` for an uninstalled/disabled surface, render a clean **Surface Unavailable** notice naming the expected plugin and offering a fallback switch to the default surface (`ai`).

#### URL Routing Contract (`core/workspace-route.ts`)
- App piece format:
  - `~settings` → Workspace Settings face (`<Settings target={focus} />`), keeping Settings inside the app per Pi Roam `apps.md`.
  - `~<surface-id>` or `~<surface-id>/<inner-piece>` → Active surface with its inner route piece forwarded verbatim.
  - Empty piece → Default surface (`ai`).
- `parse` is a strict trust boundary: malformed segments return `undefined` (never throw) and fall back safely to the default surface.
- Split panes are encoded cleanly in app state / optional query piece so desktop splits and mobile drawers stay responsive (`keepMounted` drawer per Pi Roam `recipes.md`).

---

## 3. Leveraging Pi Roam & Its Foundational Libraries

| Foundational Library / Primitive | How `igouss.workspace` Uses It |
| :--- | :--- |
| **`@earendil-works/chord`** | Powers all five extension registries (`Registry`), swappable `Components` (`{ replaces: true }`), push-reactive state (`self.derive`, `useHeld`), live plugin hot-reload (`pi-roam apply`), versioned/fingerprinted `table` + `evolveTable` storage, and unified principals (`person` / `worker` / `server`). |
| **`@earendil-works/pi-env`** | Provides one uniform remote execution, file I/O, `KeptTerminals`, and `ForwardCarriers` (`pi.ports`) layer across `This device`, Gondolin micro-VMs (`igouss.gondolin`), Tailscale Relay VMs (`igouss.relay`), and SSH hosts (`pi.ssh`). Enables `rcarmo.editor`, multi-host terminals, and proxied Web IDE / remote GUI streams with zero custom SSH/file daemons. |
| **`@earendil-works/pi-durable`** | Backs durable AI sessions, subagent trees, and collaborative texts across restarts and desktop↔phone roaming. |
| **`@earendil-works/pi-codemode` & `pi.secrets`** | Confines agent workspace actions to typed RBAC-checked tools (`igouss__gondolin__sandbox`, `igouss__wayland_gui__*`, `rcarmo__editor__open`, `igouss__rexweb__*`) while keeping raw tokens strictly inside Pi's `Secrets` vault (never exposed to browser or guest). |
| **`@earendil-works/elanor-*` & `pi.commands`** | Supplies adaptive `Sidebar` (desktop) + `keepMounted` `Drawer` (mobile), 56 Pi Roam themes, Shiki highlighting (`@earendil-works/elanor-code-themes`), Markdown rendering, and unified ⌘K command dispatch (`Commands`, `KeyRules`). |
| **`@earendil-works/pi-schema`** | Eval-free compiled boundary validation (`obj`, `union`, `oneOf`, bounded `str`/`arr`/`int`) for every RPC, thing input, and tool call. |
| **Pi Roam Platform (`Places`, `HostedView`, `Inbox`, `Mentions`)** | `igouss.workspace.place` opens with `WorkspaceApp` (`opensWith`) and inherits Places/Roles/Share/Settings; `<HostedView>` embeds `pi-kanban-orchestrator` and `superdao.journal` with zero forks; `Inbox` (`requestForm`) centralizes approvals; `MentionTypes` allows `@`-mentioning sandboxes, cards, journal notes, and GUI screenshots in any AI chat. |

---

## 4. Alignment & Deliberate Deviations from `igouss/architecture`

### What Follows `igouss/architecture` Directly
- **Tier 0→1 discipline** (no premature Tier 2 distributed ceremony).
- **Functional Core / Imperative Shell** with synchronous Decider modules and sum-type lifecycles (`core/`).
- **Failure Taxonomy** (boundary parse vs. domain `Rejection` vs. typed outbound port failure).
- **Ports & in-memory twins** for fast offline story & property tests.
- **Mechanical enforcement** (`scripts/check-core-purity.mjs`, strict `tsc`, Biome `--error-on-warnings`, `devbox-nix` `framework.nix` eval + live-smoke gates, test `/** covers: ... */` traceability).

### Deliberate Host-Driven Deviations (Documented in `docs/adr/`)
- **[`D1`](docs/adr/D1-react-elanor-over-effect-ui.md):** React + Elanor instead of Effect UI for Pi Roam web facets (required to mount `<HostedView>` and participate in Pi Roam's React/Chord host).
- **[`D2`](docs/adr/D2-chord-zero-dep-over-effect-runtime.md):** Zero-dep plain TS + Chord DI/schemas instead of Effect 4.x inside plugin facets (avoids dual DI containers; future out-of-process Wayland capture daemon may use Tier 1 Rust or Effect 4.x directly).
- **[`D3`](docs/adr/D3-flat-plugin-layout-with-core-purity-gate.md):** Flat Pi Roam plugin layout + `core/` purity script instead of `pnpm` workspace packages (required by `devbox-nix/modules/pi-plugins/framework.nix`).
- **[`D4`](docs/adr/D4-pi-roam-things-and-vault-storage.md):** Pi Roam `Things`, Chord `Store`, and `Secrets` vault as driven storage adapters instead of plugin-owned SQLite.
- **[`D5`](docs/adr/D5-community-plugins-behind-surface-acls.md):** Adopting upstream community plugins behind thin `WorkspaceSurfaces` ACLs rather than reimplementing or forking them.
- **[`D6`](docs/adr/D6-separate-repos-per-component.md):** Separate GitHub repository per independent component orchestrated by `devbox-nix`.
- **[`D7`](docs/adr/D7-headless-hyprland-wayvnc-to-webcodecs.md):** Headless Hyprland + `wayvnc`/noVNC in V1 behind a `GuiStreamTransport` port, cleanly upgradable to VA-API H.264 + WebCodecs in V2.
