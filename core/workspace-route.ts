import { isValidSurfaceSlug } from "./surface-registry.ts";

export type WorkspaceRoute =
  | { readonly kind: "default" }
  | { readonly kind: "settings" }
  | {
      readonly kind: "surface";
      readonly slug: string;
      readonly inner: readonly string[];
    };

export const WORKSPACE_DEFAULT_ROUTE: WorkspaceRoute = { kind: "default" };
export const WORKSPACE_SETTINGS_ROUTE: WorkspaceRoute = { kind: "settings" };

const SETTINGS_SEGMENT = "~settings";
const SAFE_INNER_SEGMENT_RE = /^[A-Za-z0-9._~:@!$&'()*+,;=-]+$/;

export function isValidInnerSegment(segment: string): boolean {
  if (segment.length === 0 || segment === "." || segment === "..") {
    return false;
  }
  return SAFE_INNER_SEGMENT_RE.test(segment);
}

export function parseWorkspaceSegments(segments: readonly string[]): WorkspaceRoute | undefined {
  if (segments.length === 0) {
    return WORKSPACE_DEFAULT_ROUTE;
  }

  const first = segments[0];
  if (first === undefined || !first.startsWith("~")) {
    return undefined;
  }

  if (first === SETTINGS_SEGMENT) {
    return segments.length === 1 ? WORKSPACE_SETTINGS_ROUTE : undefined;
  }

  const slug = first.slice(1);
  if (!isValidSurfaceSlug(slug)) {
    return undefined;
  }

  const inner = segments.slice(1);
  for (const segment of inner) {
    if (!isValidInnerSegment(segment)) {
      return undefined;
    }
  }

  return { kind: "surface", slug, inner };
}

export function formatWorkspaceSegments(route: WorkspaceRoute): readonly string[] {
  switch (route.kind) {
    case "default":
      return [];
    case "settings":
      return [SETTINGS_SEGMENT];
    case "surface": {
      if (!isValidSurfaceSlug(route.slug)) {
        throw new Error(`Invalid workspace surface slug: "${route.slug}"`);
      }
      for (const segment of route.inner) {
        if (!isValidInnerSegment(segment)) {
          throw new Error(`Invalid workspace inner route segment: "${segment}"`);
        }
      }
      return [`~${route.slug}`, ...route.inner];
    }
  }
}

export function parseWorkspacePiece(piece: string): WorkspaceRoute | undefined {
  if (piece.length === 0) {
    return WORKSPACE_DEFAULT_ROUTE;
  }
  if (piece.startsWith("/") || piece.endsWith("/")) {
    return undefined;
  }
  return parseWorkspaceSegments(piece.split("/"));
}

export function formatWorkspacePiece(route: WorkspaceRoute): string {
  return formatWorkspaceSegments(route).join("/");
}
