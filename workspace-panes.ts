import { plugin } from "@earendil-works/pi-roam/v1/web";
import {
  activatePane,
  applyPaneEdit,
  closePanes,
  groupOf,
  openPane,
  type PaneEdit,
  type PaneGroupId,
  type PaneId,
  type PaneNode,
  paneTree,
  parsePaneTree,
} from "@earendil-works/pi-roam/v1/web/layout";

const workspaceWeb = plugin("igouss.workspace");

/** Primary non-closable pane holding the active workspace surface. */
export const PRIMARY_SURFACE_PANE = "surface" as PaneId;

const PROVIDER_PREFIX = "provider:";

/** Persisted workspace pane layout state stored per person and device in a Pi Roam `pageSlot`. */
export type WorkspacePaneState = {
  readonly tree: PaneNode;
  readonly focused: PaneId;
};

export const FRESH_WORKSPACE_PANES: WorkspacePaneState = {
  tree: paneTree([PRIMARY_SURFACE_PANE]),
  focused: PRIMARY_SURFACE_PANE,
};

/** Build a stable `PaneId` for a contributed `WorkspacePaneProvider`. */
export function paneIdForProvider(providerId: string): PaneId {
  return `${PROVIDER_PREFIX}${providerId}` as PaneId;
}

/** Extract the `WorkspacePaneProvider.id` from a `PaneId`, or `undefined` for the primary pane. */
export function providerIdFromPane(pane: PaneId): string | undefined {
  if (!pane.startsWith(PROVIDER_PREFIX)) {
    return undefined;
  }
  const id = pane.slice(PROVIDER_PREFIX.length);
  return id.length > 0 ? id : undefined;
}

/** Trust-boundary parser for persisted workspace pane trees read back from browser storage. */
export function parseWorkspacePaneState(value: unknown): WorkspacePaneState | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  const tree = parsePaneTree(record.tree);
  if (tree === undefined || groupOf(tree, PRIMARY_SURFACE_PANE) === undefined) {
    return undefined;
  }
  const focusedRaw = typeof record.focused === "string" ? (record.focused as PaneId) : undefined;
  const focused =
    focusedRaw !== undefined && groupOf(tree, focusedRaw) !== undefined
      ? focusedRaw
      : PRIMARY_SURFACE_PANE;
  return { tree, focused };
}

/** Stored page slot persisting the workspace `PaneLayout` tree across reloads and plugin applies. */
export const WorkspacePanesSlot = workspaceWeb.pageSlot<WorkspacePaneState>("panes", {
  initial: FRESH_WORKSPACE_PANES,
  stored: { version: 1, parse: parseWorkspacePaneState },
});

/** Apply a `PaneLayout` edit (tab click, drag, split, resize) to the stored workspace tree. */
export function applyWorkspacePaneEdit(
  state: WorkspacePaneState,
  edit: PaneEdit,
): WorkspacePaneState {
  const tree = applyPaneEdit(state.tree, edit);
  if (tree === state.tree) {
    return state;
  }
  return { ...state, tree };
}

/** Open (or focus if already open) a pane provider inside `PaneLayout`. */
export function openWorkspacePaneProvider(
  state: WorkspacePaneState,
  providerId: string,
  targetGroup?: PaneGroupId,
): WorkspacePaneState {
  const pane = paneIdForProvider(providerId);
  if (groupOf(state.tree, pane) !== undefined) {
    return {
      tree: activatePane(state.tree, pane),
      focused: pane,
    };
  }
  const anchor = targetGroup === undefined ? PRIMARY_SURFACE_PANE : state.focused;
  const tree = openPane(state.tree, pane, anchor);
  return {
    tree: activatePane(tree, pane),
    focused: pane,
  };
}

/** Close one or more closable panes (never closing the primary surface pane). */
export function closeWorkspacePanes(
  state: WorkspacePaneState,
  panes: readonly PaneId[],
): WorkspacePaneState {
  const closable = panes.filter((pane) => pane !== PRIMARY_SURFACE_PANE);
  if (closable.length === 0) {
    return state;
  }
  const result = closePanes(state.tree, closable, state.focused);
  return {
    tree: result.tree,
    focused: result.focus ?? PRIMARY_SURFACE_PANE,
  };
}
