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

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function hasForbiddenRawPieceChar(piece: string): boolean {
  for (let i = 0; i < piece.length; i += 1) {
    const ch = piece[i];
    const code = piece.charCodeAt(i);
    if (ch === "?" || ch === "#" || ch === " " || code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function encodePieceSegment(segment: string): string {
  return encodeURIComponent(segment).replaceAll("%3A", ":");
}

export function isValidInnerSegment(segment: string): boolean {
  if (segment.length === 0 || segment === "." || segment === "..") {
    return false;
  }
  if (segment.includes("/") || segment.includes("\\") || hasControlChar(segment)) {
    return false;
  }
  return true;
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
  if (piece.startsWith("/") || piece.endsWith("/") || hasForbiddenRawPieceChar(piece)) {
    return undefined;
  }
  const rawSegments = piece.split("/");
  const decoded: string[] = [];
  for (const raw of rawSegments) {
    if (raw.length === 0) {
      return undefined;
    }
    try {
      decoded.push(decodeURIComponent(raw));
    } catch {
      return undefined;
    }
  }
  return parseWorkspaceSegments(decoded);
}

export function formatWorkspacePiece(route: WorkspaceRoute): string {
  return formatWorkspaceSegments(route).map(encodePieceSegment).join("/");
}
