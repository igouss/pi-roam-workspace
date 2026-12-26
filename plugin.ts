import { plugin } from "@earendil-works/pi-roam/v1";

/** Plugin descriptor for `igouss.workspace` (must match `plugin.json`). */
export const workspacePlugin = plugin("igouss.workspace");

/** Standalone Workspace app token (`igouss.workspace.app`), used for `Opens with` and navigation. */
export const WorkspaceApp = workspacePlugin.app("app");
