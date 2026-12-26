export const SURFACE_SECTIONS = ["work", "build", "infra"] as const;
export type SurfaceSection = (typeof SURFACE_SECTIONS)[number];

export const SURFACE_SCOPES = ["place", "global"] as const;
export type SurfaceScope = (typeof SURFACE_SCOPES)[number];

export const SURFACE_CAPABILITIES = [
  "ai",
  "code",
  "kanban",
  "journal",
  "terminals",
  "gui",
  "ci",
] as const;
export type SurfaceCapability = (typeof SURFACE_CAPABILITIES)[number];

export const RESERVED_SURFACE_SLUGS = ["settings"] as const;

const NAMESPACED_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/;
const SURFACE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED_SLUG_SET: ReadonlySet<string> = new Set(RESERVED_SURFACE_SLUGS);
const SECTION_SET: ReadonlySet<string> = new Set(SURFACE_SECTIONS);
const SCOPE_SET: ReadonlySet<string> = new Set(SURFACE_SCOPES);
const CAPABILITY_SET: ReadonlySet<string> = new Set(SURFACE_CAPABILITIES);

const SECTION_RANK: Readonly<Record<SurfaceSection, number>> = {
  work: 0,
  build: 1,
  infra: 2,
};

export interface SurfaceDescriptor {
  readonly id: string;
  readonly slug: string;
  readonly section: SurfaceSection;
  readonly scope: SurfaceScope;
  readonly order: number;
  readonly capability?: SurfaceCapability;
}

export interface SurfacePreferences {
  readonly preferredSurfaceByCapability?: Readonly<Partial<Record<SurfaceCapability, string>>>;
}

export type SurfaceResolutionWarning =
  | { readonly kind: "invalid-id"; readonly id: string }
  | { readonly kind: "duplicate-id"; readonly id: string }
  | { readonly kind: "invalid-slug"; readonly id: string; readonly slug: string }
  | { readonly kind: "reserved-slug"; readonly id: string; readonly slug: string }
  | { readonly kind: "invalid-section"; readonly id: string; readonly section: string }
  | { readonly kind: "invalid-scope"; readonly id: string; readonly scope: string }
  | { readonly kind: "invalid-order"; readonly id: string; readonly order: number }
  | { readonly kind: "invalid-capability"; readonly id: string; readonly capability: string }
  | {
      readonly kind: "duplicate-slug";
      readonly id: string;
      readonly requestedSlug: string;
      readonly assignedSlug: string;
    };

export interface ResolvedSurface<T extends SurfaceDescriptor> {
  readonly surface: T;
  readonly slug: string;
  readonly disambiguated: boolean;
}

export interface ResolvedSurfaces<T extends SurfaceDescriptor> {
  readonly ordered: readonly ResolvedSurface<T>[];
  readonly bySection: Readonly<Record<SurfaceSection, readonly ResolvedSurface<T>[]>>;
  readonly byId: ReadonlyMap<string, ResolvedSurface<T>>;
  readonly bySlug: ReadonlyMap<string, ResolvedSurface<T>>;
  readonly byCapability: ReadonlyMap<SurfaceCapability, readonly ResolvedSurface<T>[]>;
  readonly preferredByCapability: ReadonlyMap<SurfaceCapability, ResolvedSurface<T>>;
  readonly warnings: readonly SurfaceResolutionWarning[];
}

export function isValidNamespacedId(id: string): boolean {
  return NAMESPACED_ID_RE.test(id);
}

export function isValidSurfaceSlug(slug: string): boolean {
  return SURFACE_SLUG_RE.test(slug) && !RESERVED_SLUG_SET.has(slug);
}

function validateShape(entry: SurfaceDescriptor): SurfaceResolutionWarning | undefined {
  if (!isValidNamespacedId(entry.id)) {
    return { kind: "invalid-id", id: entry.id };
  }
  if (RESERVED_SLUG_SET.has(entry.slug)) {
    return { kind: "reserved-slug", id: entry.id, slug: entry.slug };
  }
  if (!SURFACE_SLUG_RE.test(entry.slug)) {
    return { kind: "invalid-slug", id: entry.id, slug: entry.slug };
  }
  if (!SECTION_SET.has(entry.section)) {
    return { kind: "invalid-section", id: entry.id, section: String(entry.section) };
  }
  if (!SCOPE_SET.has(entry.scope)) {
    return { kind: "invalid-scope", id: entry.id, scope: String(entry.scope) };
  }
  if (!Number.isFinite(entry.order)) {
    return { kind: "invalid-order", id: entry.id, order: entry.order };
  }
  if (entry.capability !== undefined && !CAPABILITY_SET.has(entry.capability)) {
    return {
      kind: "invalid-capability",
      id: entry.id,
      capability: String(entry.capability),
    };
  }
  return undefined;
}

function allocateDisambiguatedSlug(id: string, usedSlugs: ReadonlySet<string>): string {
  const base = id.replaceAll(".", "-");
  if (!(usedSlugs.has(base) || RESERVED_SLUG_SET.has(base))) {
    return base;
  }
  let suffix = 2;
  while (usedSlugs.has(`${base}-${suffix}`) || RESERVED_SLUG_SET.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

function compareStrings(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function compareDescriptors(a: SurfaceDescriptor, b: SurfaceDescriptor): number {
  const sectionDiff = SECTION_RANK[a.section] - SECTION_RANK[b.section];
  if (sectionDiff !== 0) {
    return sectionDiff;
  }
  const orderDiff = a.order - b.order;
  if (orderDiff !== 0) {
    return orderDiff;
  }
  const idDiff = compareStrings(a.id, b.id);
  if (idDiff !== 0) {
    return idDiff;
  }
  return compareStrings(a.slug, b.slug);
}

function compareWarnings(a: SurfaceResolutionWarning, b: SurfaceResolutionWarning): number {
  const idDiff = compareStrings(a.id, b.id);
  if (idDiff !== 0) {
    return idDiff;
  }
  return compareStrings(a.kind, b.kind);
}

function collectByCapability<T extends SurfaceDescriptor>(
  ordered: readonly ResolvedSurface<T>[],
  preferences: SurfacePreferences,
): {
  readonly byCapability: ReadonlyMap<SurfaceCapability, readonly ResolvedSurface<T>[]>;
  readonly preferredByCapability: ReadonlyMap<SurfaceCapability, ResolvedSurface<T>>;
} {
  const grouped = new Map<SurfaceCapability, ResolvedSurface<T>[]>();
  for (const item of ordered) {
    const cap = item.surface.capability;
    if (cap === undefined) {
      continue;
    }
    const bucket = grouped.get(cap);
    if (bucket === undefined) {
      grouped.set(cap, [item]);
    } else {
      bucket.push(item);
    }
  }

  const preferred = new Map<SurfaceCapability, ResolvedSurface<T>>();
  const prefMap = preferences.preferredSurfaceByCapability;
  for (const [cap, items] of grouped) {
    const desiredId = prefMap?.[cap];
    const match =
      desiredId === undefined ? undefined : items.find((i) => i.surface.id === desiredId);
    const chosen = match ?? items[0];
    if (chosen !== undefined) {
      preferred.set(cap, chosen);
    }
  }

  return { byCapability: grouped, preferredByCapability: preferred };
}

function partitionByShape<T extends SurfaceDescriptor>(
  registered: readonly T[],
): {
  readonly candidates: T[];
  readonly warnings: SurfaceResolutionWarning[];
} {
  const warnings: SurfaceResolutionWarning[] = [];
  const candidates: T[] = [];

  for (const entry of registered) {
    const warning = validateShape(entry);
    if (warning === undefined) {
      candidates.push(entry);
    } else {
      warnings.push(warning);
    }
  }

  warnings.sort(compareWarnings);
  candidates.sort(compareDescriptors);
  return { candidates, warnings };
}

export function resolveSurfaces<T extends SurfaceDescriptor>(
  registered: readonly T[],
  preferences: SurfacePreferences = {},
): ResolvedSurfaces<T> {
  const { candidates, warnings } = partitionByShape(registered);
  const seenIds = new Set<string>();
  const usedSlugs = new Set<string>();
  const resolved: ResolvedSurface<T>[] = [];

  for (const entry of candidates) {
    if (seenIds.has(entry.id)) {
      warnings.push({ kind: "duplicate-id", id: entry.id });
      continue;
    }

    seenIds.add(entry.id);
    if (usedSlugs.has(entry.slug)) {
      const assignedSlug = allocateDisambiguatedSlug(entry.id, usedSlugs);
      usedSlugs.add(assignedSlug);
      warnings.push({
        kind: "duplicate-slug",
        id: entry.id,
        requestedSlug: entry.slug,
        assignedSlug,
      });
      resolved.push({ surface: entry, slug: assignedSlug, disambiguated: true });
    } else {
      usedSlugs.add(entry.slug);
      resolved.push({ surface: entry, slug: entry.slug, disambiguated: false });
    }
  }

  const byId = new Map<string, ResolvedSurface<T>>();
  const bySlug = new Map<string, ResolvedSurface<T>>();
  const work: ResolvedSurface<T>[] = [];
  const build: ResolvedSurface<T>[] = [];
  const infra: ResolvedSurface<T>[] = [];

  for (const item of resolved) {
    byId.set(item.surface.id, item);
    bySlug.set(item.slug, item);
    if (item.surface.section === "work") {
      work.push(item);
    } else if (item.surface.section === "build") {
      build.push(item);
    } else {
      infra.push(item);
    }
  }

  const { byCapability, preferredByCapability } = collectByCapability(resolved, preferences);

  return {
    ordered: resolved,
    bySection: { work, build, infra },
    byId,
    bySlug,
    byCapability,
    preferredByCapability,
    warnings,
  };
}

export function resolveDefaultSurface<T extends SurfaceDescriptor>(
  resolved: ResolvedSurfaces<T>,
  defaultSlug = "ai",
): ResolvedSurface<T> | undefined {
  return resolved.bySlug.get(defaultSlug) ?? resolved.ordered[0];
}
