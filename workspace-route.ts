import type { RouteShape } from "@earendil-works/pi-roam/v1/web";
import { formatWorkspaceSegments, parseWorkspaceSegments } from "./core/workspace-route.ts";

/** Pi Roam `appView` route value (`inner` segments are carried separately in `ViewRoute.inner`). */
export type WorkspaceRouteValue =
  | { readonly kind: "default" }
  | { readonly kind: "settings" }
  | { readonly kind: "surface"; readonly slug: string };

/** Default app piece (empty segments). */
export const WORKSPACE_DEFAULT_PIECE: WorkspaceRouteValue = { kind: "default" };

/** Settings piece declared in `appView({ settingsPiece })` so Settings stays inside `WorkspaceApp`. */
export const WORKSPACE_SETTINGS_PIECE: WorkspaceRouteValue = { kind: "settings" };

/** Pi Roam `RouteShape` backed by pure hostless `core/workspace-route.ts`. */
export const workspaceRouteShape: RouteShape<WorkspaceRouteValue> = {
  parse(segments) {
    const parsed = parseWorkspaceSegments(segments);
    if (parsed === undefined) {
      return undefined;
    }
    if (parsed.kind === "surface") {
      return {
        value: { kind: "surface", slug: parsed.slug },
        inner: parsed.inner,
      };
    }
    return { value: parsed, inner: [] };
  },
  format(value) {
    if (value.kind === "surface") {
      return formatWorkspaceSegments({ kind: "surface", slug: value.slug, inner: [] });
    }
    return formatWorkspaceSegments(value);
  },
};
