import type { ComposeContext, RegistryTable } from "@earendil-works/pi-roam/v1";
import type {
  WorkspaceLauncherAction,
  WorkspacePaneProvider,
  WorkspaceStatusItem,
  WorkspaceSurface,
} from "./contract.web.ts";

/**
 * Flatten contributed surfaces in plugin order. Duplicate-slug disambiguation and strict
 * validation run deterministically in `core/surface-registry.ts` (`resolveSurfaces`).
 */
export function composeSurfaces(
  table: RegistryTable<readonly WorkspaceSurface[]>,
): readonly WorkspaceSurface[] {
  const out: WorkspaceSurface[] = [];
  for (const { value } of table) {
    for (const entry of value) {
      out.push(entry);
    }
  }
  return out;
}

/** Deduplicate contributed pane providers by namespaced `id`, reporting conflicts. */
export function composePaneProviders(
  table: RegistryTable<readonly WorkspacePaneProvider[]>,
  { report }: ComposeContext,
): readonly WorkspacePaneProvider[] {
  const byId = new Map<
    string,
    { readonly entry: WorkspacePaneProvider; readonly plugin: string }
  >();
  for (const { value, plugin } of table) {
    for (const entry of value) {
      const existing = byId.get(entry.id);
      if (existing === undefined) {
        byId.set(entry.id, { entry, plugin });
      } else {
        report({
          message: `workspace pane provider "${entry.id}" is contributed twice`,
          plugins: [existing.plugin, plugin],
        });
      }
    }
  }
  return [...byId.values()].map(({ entry }) => entry).sort((a, b) => a.id.localeCompare(b.id));
}

/** Deduplicate status items by namespaced `id` and sort deterministically by `(order, id)`. */
export function composeStatusItems(
  table: RegistryTable<readonly WorkspaceStatusItem[]>,
  { report }: ComposeContext,
): readonly WorkspaceStatusItem[] {
  const byId = new Map<string, { readonly entry: WorkspaceStatusItem; readonly plugin: string }>();
  for (const { value, plugin } of table) {
    for (const entry of value) {
      const existing = byId.get(entry.id);
      if (existing === undefined) {
        byId.set(entry.id, { entry, plugin });
      } else {
        report({
          message: `workspace status item "${entry.id}" is contributed twice`,
          plugins: [existing.plugin, plugin],
        });
      }
    }
  }
  return [...byId.values()]
    .map(({ entry }) => entry)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/** Deduplicate launcher actions by namespaced `id` and sort deterministically by `id`. */
export function composeLauncherActions(
  table: RegistryTable<readonly WorkspaceLauncherAction[]>,
  { report }: ComposeContext,
): readonly WorkspaceLauncherAction[] {
  const byId = new Map<
    string,
    { readonly entry: WorkspaceLauncherAction; readonly plugin: string }
  >();
  for (const { value, plugin } of table) {
    for (const entry of value) {
      const existing = byId.get(entry.id);
      if (existing === undefined) {
        byId.set(entry.id, { entry, plugin });
      } else {
        report({
          message: `workspace launcher action "${entry.id}" is contributed twice`,
          plugins: [existing.plugin, plugin],
        });
      }
    }
  }
  return [...byId.values()].map(({ entry }) => entry).sort((a, b) => a.id.localeCompare(b.id));
}
