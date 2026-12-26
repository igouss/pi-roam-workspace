import {
  isValidNamespacedId,
  isValidSurfaceSlug,
  RESERVED_SURFACE_SLUGS,
  type ResolvedSurface,
  type ResolvedSurfaces,
  resolveDefaultSurface,
  resolveSurfaces,
  SURFACE_CAPABILITIES,
  SURFACE_SCOPES,
  SURFACE_SECTIONS,
  type SurfaceCapability,
  type SurfaceDescriptor,
  type SurfacePreferences,
  type SurfaceResolutionWarning,
  type SurfaceScope,
  type SurfaceSection,
} from "./core/surface-registry.ts";
import {
  formatWorkspacePiece,
  formatWorkspaceSegments,
  isValidInnerSegment,
  parseWorkspacePiece,
  parseWorkspaceSegments,
  WORKSPACE_DEFAULT_ROUTE,
  WORKSPACE_SETTINGS_ROUTE,
  type WorkspaceRoute,
} from "./core/workspace-route.ts";
import { WorkspaceApp, workspacePlugin } from "./plugin.ts";

/** Canonical Pi Roam plugin identifier for `igouss.workspace`. */
export const WORKSPACE_PLUGIN_ID = "igouss.workspace" as const;

export type {
  ResolvedSurface,
  ResolvedSurfaces,
  SurfaceCapability,
  SurfaceDescriptor,
  SurfacePreferences,
  SurfaceResolutionWarning,
  SurfaceScope,
  SurfaceSection,
  WorkspaceRoute,
};

export {
  formatWorkspacePiece,
  formatWorkspaceSegments,
  isValidInnerSegment,
  isValidNamespacedId,
  isValidSurfaceSlug,
  parseWorkspacePiece,
  parseWorkspaceSegments,
  RESERVED_SURFACE_SLUGS,
  resolveDefaultSurface,
  resolveSurfaces,
  SURFACE_CAPABILITIES,
  SURFACE_SCOPES,
  SURFACE_SECTIONS,
  WORKSPACE_DEFAULT_ROUTE,
  WORKSPACE_SETTINGS_ROUTE,
  WorkspaceApp,
  workspacePlugin,
};
