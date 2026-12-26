import type { MessageData, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { namedContext, plugin, type RouteShape } from "@earendil-works/pi-roam/v1/web";
import type { ComponentType } from "react";
import type {
  SurfaceCapability,
  SurfaceDescriptor,
  SurfaceScope,
  SurfaceSection,
} from "./core/surface-registry.ts";
import { workspacePlugin } from "./plugin.ts";

/** Page-facet name maker for `igouss.workspace` component tokens and page slots. */
const workspaceWeb = plugin("igouss.workspace");

/** Context passed to an active surface rendered inside `WorkspaceApp`. */
export interface WorkspaceSurfaceProps {
  /** Active standard Pi Roam Place (`null` when opened at Home without a place). */
  readonly workspace: WorkspaceId | null;
  /** Resolved route slug for this surface. */
  readonly slug: string;
  /** Verbatim inner route segments after `~<slug>/`. */
  readonly inner: readonly string[];
  /** Navigate within this surface's inner piece. */
  readonly onInner: (inner: readonly string[], how?: "push" | "replace") => void;
  /** Open a registered pane provider in the native Pi Roam `PaneLayout`. */
  readonly openPane: (paneProviderId: string) => void;
  /** Navigate to another registered surface by slug. */
  readonly goSurface: (slug: string, inner?: readonly string[]) => void;
}

/** One top-level area registered in `WorkspaceSurfaces`. */
export interface WorkspaceSurface extends SurfaceDescriptor {
  readonly id: string;
  readonly slug: string;
  readonly capability?: SurfaceCapability;
  readonly scope: SurfaceScope;
  readonly section: SurfaceSection;
  readonly order: number;
  readonly title: MessageData;
  readonly icon: ComponentType;
  readonly badge?: ComponentType<{ readonly workspace: WorkspaceId | null }>;
  readonly component: ComponentType<WorkspaceSurfaceProps>;
  readonly route?: RouteShape<unknown>;
}

/** Props passed to a dockable pane contributed to `WorkspacePaneProviders`. */
export interface WorkspacePaneProps {
  readonly workspace: WorkspaceId | null;
  readonly paneId: string;
}

/** One dockable pane registered in `WorkspacePaneProviders` and hosted inside Pi Roam's `PaneLayout`. */
export interface WorkspacePaneProvider {
  readonly id: string;
  readonly title: MessageData;
  readonly icon: ComponentType;
  readonly keepMounted?: boolean;
  readonly component: ComponentType<WorkspacePaneProps>;
}

/** One status widget rendered in the persistent workspace rail footer or header. */
export interface WorkspaceStatusItem {
  readonly id: string;
  readonly order: number;
  readonly placement: "rail-footer" | "header";
  readonly component: ComponentType<{ readonly workspace: WorkspaceId | null }>;
}

/** Action context passed to `WorkspaceLauncherAction.run`. */
export interface WorkspaceActionContext {
  readonly workspace: WorkspaceId | null;
  readonly goSurface: (slug: string, inner?: readonly string[]) => void;
  readonly openPane: (paneProviderId: string) => void;
}

/** One quick-launch action contributed to `WorkspaceLauncherActions`. */
export interface WorkspaceLauncherAction {
  readonly id: string;
  readonly group: SurfaceSection;
  readonly title: MessageData;
  readonly icon: ComponentType;
  readonly shortcut?: string;
  readonly run: (ctx: WorkspaceActionContext) => void;
}

/** Result emitted when a `SandboxLauncherToken` resolves a machine and folder target. */
export interface SandboxLaunchResult {
  readonly machine: MachineId;
  readonly folder: string;
}

/** Props for `SandboxLauncherToken`, implemented inward by `igouss.gondolin` (`SandboxStartPicker`). */
export interface SandboxLauncherProps {
  readonly workspace: WorkspaceId;
  readonly defaultFolder?: string;
  readonly disabled?: boolean;
  readonly onResolved: (target: SandboxLaunchResult) => void;
}

/** Props for swappable `WorkspaceShell` and `WorkspaceRail` tokens. */
export interface WorkspaceShellProps {
  readonly workspace: WorkspaceId | null;
}

/** Registry of top-level surfaces shown in the persistent workspace rail. */
export const WorkspaceSurfaces = workspacePlugin.registry<
  readonly WorkspaceSurface[],
  readonly WorkspaceSurface[]
>("surfaces", { version: 1 });

/** Registry of dockable pane providers rendered inside Pi Roam's native `PaneLayout`. */
export const WorkspacePaneProviders = workspacePlugin.registry<
  readonly WorkspacePaneProvider[],
  readonly WorkspacePaneProvider[]
>("pane-providers", { version: 1 });

/** Registry of status widgets displayed in the workspace rail footer or header. */
export const WorkspaceStatusItems = workspacePlugin.registry<
  readonly WorkspaceStatusItem[],
  readonly WorkspaceStatusItem[]
>("status-items", { version: 1 });

/** Registry of workspace launcher actions contributed by plugins. */
export const WorkspaceLauncherActions = workspacePlugin.registry<
  readonly WorkspaceLauncherAction[],
  readonly WorkspaceLauncherAction[]
>("launcher-actions", { version: 1 });

/**
 * Swappable sandbox launcher token implemented inward by `igouss.gondolin`
 * via `componentOf(SandboxLauncherToken, SandboxStartPicker, { replaces: true })`.
 * Falls back cleanly to Pi Roam's built-in `LocationPicker` when `igouss.gondolin` is disabled.
 */
export const SandboxLauncherToken =
  workspaceWeb.component<SandboxLauncherProps>("sandbox-launcher");

/** Swappable workspace shell component token. */
export const WorkspaceShell = workspaceWeb.component<WorkspaceShellProps>("shell");

/** Swappable workspace rail component token. */
export const WorkspaceRail = workspaceWeb.component<WorkspaceShellProps>("rail");

/** Shared workspace context value exposed via `namedContext` (hot-reload safe). */
export interface WorkspaceContextValue {
  readonly workspace: WorkspaceId | null;
  readonly activeSlug: string | null;
  readonly goSurface: (slug: string, inner?: readonly string[]) => void;
  readonly openPane: (paneProviderId: string) => void;
}

/** Hot-reload-safe workspace context using Pi Roam's `namedContext` (never raw `createContext`). */
export const WorkspaceContext = namedContext<WorkspaceContextValue | null>(
  "igouss.workspace.context",
  null,
);
