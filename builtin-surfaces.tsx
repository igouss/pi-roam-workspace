import { Button } from "@earendil-works/elanor-react";
import {
  AutoAwesomeIcon,
  homePath,
  InfoIcon,
  useMessages,
  useMessageText,
  useRegistry,
} from "@earendil-works/pi-roam/v1/web";
import type { HomeTileProps, PixelGlyph } from "@earendil-works/pi-roam/v1/web/home";
import { useContext, useEffect, useState } from "react";
import {
  SandboxLauncherToken,
  type SandboxLaunchResult,
  WorkspaceContext,
  type WorkspacePaneProps,
  type WorkspacePaneProvider,
  WorkspacePaneProviders,
  type WorkspaceSurface,
  type WorkspaceSurfaceProps,
  WorkspaceSurfaces,
} from "./contract.web.ts";
import { messages } from "./messages.ts";
import { WorkspaceApp } from "./plugin.ts";
import styles from "./workspace.module.css";

const WORKSPACE_HOME_GLYPH: PixelGlyph = {
  columns: 7,
  cells: [
    [0, 0, "coral"],
    [0, 1, "coral"],
    [1, 0, "coral"],
    [1, 1, "coral"],
    [0, 3, "blue"],
    [0, 4, "blue"],
    [0, 5, "blue"],
    [0, 6, "blue"],
    [1, 3, "blue"],
    [1, 4, "blue"],
    [1, 5, "blue"],
    [1, 6, "blue"],
    [3, 0, "yellow"],
    [3, 1, "yellow"],
    [4, 0, "yellow"],
    [4, 1, "yellow"],
    [3, 3, "cyan"],
    [3, 4, "cyan"],
    [3, 5, "cyan"],
    [3, 6, "cyan"],
    [4, 3, "cyan"],
    [4, 4, "cyan"],
    [4, 5, "cyan"],
    [4, 6, "cyan"],
  ],
};

/** Opt-in Home tile opening `WorkspaceApp` (`WSP-001`, never calls `Things.offerDefaultApp`). */
export function WorkspaceHomeTile({ onTile }: HomeTileProps) {
  const { t } = useMessages(messages);
  const title = t("appTitle");

  useEffect(() => {
    onTile({
      title,
      glyph: WORKSPACE_HOME_GLYPH,
      path: homePath([], WorkspaceApp),
    });
    return () => onTile(null);
  }, [onTile, title]);

  return null;
}

function PaneProviderButton({
  provider,
  onOpen,
}: {
  readonly provider: WorkspacePaneProvider;
  readonly onOpen: (providerId: string) => void;
}) {
  const text = useMessageText();
  const label = text(provider.title);
  const Icon = provider.icon;
  return (
    <Button
      data-workspace-open-pane={provider.id}
      density="compact"
      hierarchy="secondary"
      onClick={() => onOpen(provider.id)}
    >
      <Icon />
      <span>{label}</span>
    </Button>
  );
}

/**
 * Built-in default `ai` surface (`scope: "place"`).
 * Renders `SandboxLauncherToken` (replaced inward by `igouss.gondolin` when enabled)
 * and quick actions for docking registered `WorkspacePaneProviders` in `PaneLayout`.
 */
export function AiWorkspaceSurface({ workspace, openPane }: WorkspaceSurfaceProps) {
  const { t } = useMessages(messages);
  const paneProviders = useRegistry(WorkspacePaneProviders) ?? [];
  const [resolvedTarget, setResolvedTarget] = useState<SandboxLaunchResult | null>(null);

  return (
    <section className={styles.surfaceBody} data-workspace-surface="ai">
      <header className={styles.surfaceHeader}>
        <h1 className={styles.surfaceHeading}>{t("aiSurfaceHeading")}</h1>
        <p className={styles.surfaceLead}>{t("aiSurfaceDescription")}</p>
      </header>

      {workspace === null ? (
        <p className={styles.mutedNote} data-workspace-no-place="">
          {t("aiNoPlaceHint")}
        </p>
      ) : (
        <div className={styles.launcherSection}>
          <SandboxLauncherToken onResolved={setResolvedTarget} workspace={workspace} />
          {resolvedTarget === null ? null : (
            <p className={styles.targetSummary} data-workspace-selected-target="">
              {`${t("launcherReady")}: ${resolvedTarget.machine} · ${resolvedTarget.folder}`}
            </p>
          )}
        </div>
      )}

      {paneProviders.length > 0 ? (
        <div className={styles.paneActions}>
          {paneProviders.map((provider) => (
            <PaneProviderButton key={provider.id} onOpen={openPane} provider={provider} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** Built-in dockable inspector pane showing live workspace context via `WorkspaceContext`. */
export function WorkspaceInspectorPane({ workspace, paneId }: WorkspacePaneProps) {
  const { t } = useMessages(messages);
  const ctx = useContext(WorkspaceContext);
  const surfaces = useRegistry(WorkspaceSurfaces) ?? [];
  const providers = useRegistry(WorkspacePaneProviders) ?? [];

  return (
    <section
      className={styles.inspectorBody}
      data-workspace-pane="igouss.workspace.inspector"
      data-workspace-pane-id={paneId}
    >
      <h2 className={styles.inspectorHeading}>{t("inspectorPaneHeading")}</h2>
      <dl className={styles.inspectorList}>
        <dt>{t("inspectorActivePlace")}</dt>
        <dd>{workspace ?? t("inspectorNone")}</dd>
        <dt>{t("inspectorActiveSurface")}</dt>
        <dd>{ctx?.activeSlug ?? "ai"}</dd>
        <dt>{t("inspectorRegisteredSurfaces")}</dt>
        <dd>{surfaces.length}</dd>
        <dt>{t("inspectorRegisteredPanes")}</dt>
        <dd>{providers.length}</dd>
      </dl>
    </section>
  );
}

export const AI_WORKSPACE_SURFACE: WorkspaceSurface = {
  id: "igouss.workspace.ai",
  slug: "ai",
  capability: "ai",
  scope: "place",
  section: "work",
  order: 10,
  title: messages.message("aiSurfaceTitle"),
  icon: AutoAwesomeIcon,
  component: AiWorkspaceSurface,
};

export const WORKSPACE_INSPECTOR_PANE: WorkspacePaneProvider = {
  id: "igouss.workspace.inspector",
  title: messages.message("inspectorPaneTitle"),
  icon: InfoIcon,
  component: WorkspaceInspectorPane,
};
