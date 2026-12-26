import { Button, Drawer, IconButton, Menu, Notice, Sidebar } from "@earendil-works/elanor-react";
import { bool, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
  AddIcon,
  type AppProps,
  DockToRightIcon,
  HomeIcon,
  homePath,
  MenuIcon,
  navigate,
  plugin,
  Settings,
  SettingsIcon,
  type SettingsTarget,
  type Target,
  useMessages,
  useMessageText,
  useNarrowViewport,
  usePageSlot,
  useRegistry,
  useSheet,
} from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import {
  type Pane,
  type PaneEdit,
  type PaneGroupId,
  type PaneId,
  PaneLayout,
  panesOf,
} from "@earendil-works/pi-roam/v1/web/layout";
import { type ReactNode, useCallback, useEffect, useMemo } from "react";
import {
  WorkspaceContext,
  type WorkspaceContextValue,
  type WorkspacePaneProvider,
  WorkspacePaneProviders,
  type WorkspaceStatusItem,
  WorkspaceStatusItems,
  type WorkspaceSurface,
  WorkspaceSurfaces,
} from "./contract.web.ts";
import {
  type ResolvedSurface,
  type ResolvedSurfaces,
  resolveDefaultSurface,
  resolveSurfaces,
  SURFACE_SECTIONS,
  type SurfaceSection,
} from "./core/surface-registry.ts";
import { messages } from "./messages.ts";
import { PluginErrorBoundary } from "./plugin-error-boundary.tsx";
import styles from "./workspace.module.css";
import {
  applyWorkspacePaneEdit,
  closeWorkspacePanes,
  openWorkspacePaneProvider,
  PRIMARY_SURFACE_PANE,
  providerIdFromPane,
  WorkspacePanesSlot,
} from "./workspace-panes.ts";
import {
  WORKSPACE_DEFAULT_PIECE,
  WORKSPACE_SETTINGS_PIECE,
  type WorkspaceRouteValue,
} from "./workspace-route.ts";

const workspaceWeb = plugin("igouss.workspace");

const SidebarCollapsedSlot = workspaceWeb.pageSlot("sidebar-collapsed", {
  initial: false,
  stored: { version: 1, schema: bool() },
});

const SECTION_LABEL_KEY: Readonly<
  Record<SurfaceSection, "sectionWork" | "sectionBuild" | "sectionInfra">
> = {
  work: "sectionWork",
  build: "sectionBuild",
  infra: "sectionInfra",
};

function resolveActiveWorkspace(
  focus: Target | null,
  root: WorkspaceId | null,
  path: AppProps<WorkspaceRouteValue>["path"],
): WorkspaceId | null {
  if (focus !== null) {
    return focus.workspace;
  }
  if (root !== null) {
    return root;
  }
  const last = path.at(-1);
  return last === undefined ? null : last.workspace;
}

function resolveSettingsTarget(
  focus: Target | null,
  activeWorkspace: WorkspaceId | null,
): SettingsTarget | null {
  if (focus !== null && (focus.kind === "workspace" || focus.kind === "thing")) {
    return focus;
  }
  if (activeWorkspace !== null) {
    return { kind: "workspace", workspace: activeWorkspace };
  }
  return null;
}

function SurfaceNavList({
  resolved,
  activeSlug,
  isSettings,
  activeWorkspace,
  onSelectSurface,
}: {
  readonly resolved: ResolvedSurfaces<WorkspaceSurface>;
  readonly activeSlug: string | null;
  readonly isSettings: boolean;
  readonly activeWorkspace: WorkspaceId | null;
  readonly onSelectSurface: (slug: string) => void;
}) {
  const { t } = useMessages(messages);
  const text = useMessageText();

  return (
    <nav aria-label={t("railLabel")} data-workspace-rail="">
      {SURFACE_SECTIONS.map((section) => {
        const items = resolved.bySection[section];
        if (items.length === 0) {
          return null;
        }
        return (
          <section className={styles.section} data-workspace-section={section} key={section}>
            <h2 className={styles.sectionHeading}>{t(SECTION_LABEL_KEY[section])}</h2>
            <ul className={styles.surfaceList}>
              {items.map((item) => {
                const Icon = item.surface.icon;
                const Badge = item.surface.badge;
                const current = !isSettings && activeSlug === item.slug;
                const scopeText =
                  item.surface.scope === "global" ? t("scopeGlobal") : t("scopePlace");
                return (
                  <li key={item.surface.id}>
                    <button
                      aria-current={current ? "page" : undefined}
                      className={styles.surfaceButton}
                      data-workspace-scope={item.surface.scope}
                      data-workspace-surface-id={item.surface.id}
                      data-workspace-surface-slug={item.slug}
                      onClick={() => onSelectSurface(item.slug)}
                      type="button"
                    >
                      <Icon />
                      <span className={styles.surfaceLabel}>{text(item.surface.title)}</span>
                      {Badge === undefined ? null : (
                        <PluginErrorBoundary
                          fallback={() => null}
                          resetKey={`${item.surface.id}:${activeWorkspace ?? "home"}`}
                        >
                          <Badge workspace={activeWorkspace} />
                        </PluginErrorBoundary>
                      )}
                      <span className={styles.scopePill}>{scopeText}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </nav>
  );
}

function WorkspaceRailFooter({
  activeWorkspace,
  statusItems,
  isSettings,
  showCollapse,
  collapsed,
  onSettings,
}: {
  readonly activeWorkspace: WorkspaceId | null;
  readonly statusItems: readonly WorkspaceStatusItem[];
  readonly isSettings: boolean;
  readonly showCollapse: boolean;
  readonly collapsed: boolean;
  readonly onSettings: () => void;
}) {
  const { t } = useMessages(messages);
  const footerItems = statusItems.filter((item) => item.placement === "rail-footer");

  return (
    <div className={styles.railFooter} data-workspace-rail-footer="">
      <div className={styles.footerGroup}>
        <IconButton
          aria-label={t("home")}
          density="compact"
          hierarchy="tertiary"
          onClick={() => navigate(homePath([]))}
        >
          <HomeIcon />
        </IconButton>
        {showCollapse ? (
          <Sidebar.Trigger
            aria-label={collapsed ? t("expandRail") : t("collapseRail")}
            data-workspace-rail-toggle=""
            render={<IconButton density="compact" hierarchy="tertiary" />}
          >
            <DockToRightIcon />
          </Sidebar.Trigger>
        ) : null}
      </div>
      <div className={styles.footerGroup}>
        {footerItems.map((item) => {
          const ItemComponent = item.component;
          return (
            <PluginErrorBoundary
              fallback={() => null}
              key={item.id}
              resetKey={`${item.id}:${activeWorkspace ?? "home"}`}
            >
              <ItemComponent workspace={activeWorkspace} />
            </PluginErrorBoundary>
          );
        })}
        <IconButton
          aria-label={t("settings")}
          aria-pressed={isSettings}
          data-workspace-settings-button=""
          density="compact"
          hierarchy="tertiary"
          onClick={onSettings}
        >
          <SettingsIcon />
        </IconButton>
      </div>
    </div>
  );
}

function SurfaceUnavailablePanel({
  slug,
  onReturn,
}: {
  readonly slug: string;
  readonly onReturn: () => void;
}) {
  const { t } = useMessages(messages);
  return (
    <div className={styles.unavailableWrap} data-workspace-surface-unavailable={slug}>
      <Notice.Root semantic="warning">
        <Notice.Icon />
        <Notice.Title>{`${t("surfaceUnavailableTitle")}: ~${slug}`}</Notice.Title>
        <Notice.Actions>
          <Button
            data-workspace-return-default=""
            density="compact"
            hierarchy="primary"
            onClick={onReturn}
          >
            {t("returnToDefault")}
          </Button>
        </Notice.Actions>
      </Notice.Root>
      <p className={styles.mutedNote}>{t("surfaceUnavailableBody")}</p>
    </div>
  );
}

function PluginErrorPanel({
  kind,
  pluginId,
  onRetry,
  onDismiss,
  dismissLabel,
  dismissAttr,
}: {
  readonly kind: "surface" | "pane";
  readonly pluginId: string;
  readonly onRetry: () => void;
  readonly onDismiss?: () => void;
  readonly dismissLabel?: string;
  readonly dismissAttr?: "return" | "close";
}) {
  const { t } = useMessages(messages);
  const title = kind === "surface" ? t("pluginErrorSurfaceTitle") : t("pluginErrorPaneTitle");

  return (
    <div className={styles.unavailableWrap} data-workspace-plugin-error={pluginId}>
      <Notice.Root semantic="negative">
        <Notice.Icon />
        <Notice.Title>{`${title}: ${pluginId}`}</Notice.Title>
        <Notice.Actions>
          <Button
            data-workspace-plugin-retry={pluginId}
            density="compact"
            hierarchy="secondary"
            onClick={onRetry}
          >
            {t("retry")}
          </Button>
          {onDismiss !== undefined && dismissLabel !== undefined ? (
            <Button
              data-workspace-plugin-dismiss={dismissAttr ?? "dismiss"}
              density="compact"
              hierarchy="primary"
              onClick={onDismiss}
            >
              {dismissLabel}
            </Button>
          ) : null}
        </Notice.Actions>
      </Notice.Root>
      <p className={styles.mutedNote}>{t("pluginErrorBody")}</p>
    </div>
  );
}

function PaneAddButton({
  providers,
  groupId,
  onOpenPane,
}: {
  readonly providers: readonly WorkspacePaneProvider[];
  readonly groupId: PaneGroupId;
  readonly onOpenPane: (providerId: string, groupId: PaneGroupId) => void;
}) {
  const { t } = useMessages(messages);
  const text = useMessageText();
  if (providers.length === 0) {
    return null;
  }
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={t("addPane")}
        data-workspace-add-pane=""
        render={<IconButton density="compact" hierarchy="tertiary" />}
      >
        <AddIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            {providers.map((provider) => {
              const Icon = provider.icon;
              return (
                <Menu.Item key={provider.id} onClick={() => onOpenPane(provider.id, groupId)}>
                  <Icon />
                  <span>{text(provider.title)}</span>
                </Menu.Item>
              );
            })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function ActiveSurfacePaneHost({
  activeWorkspace,
  activeSurface,
  inner,
  providers,
  onInner,
  onReturnDefault,
  goSurface,
}: {
  readonly activeWorkspace: WorkspaceId | null;
  readonly activeSurface: ResolvedSurface<WorkspaceSurface>;
  readonly inner: readonly string[];
  readonly providers: readonly WorkspacePaneProvider[];
  readonly onInner: (nextInner: readonly string[], how?: "push" | "replace") => void;
  readonly onReturnDefault: () => void;
  readonly goSurface: (slug: string, nextInner?: readonly string[]) => void;
}) {
  const { t } = useMessages(messages);
  const text = useMessageText();
  const slotPart = activeWorkspace ?? "home";
  const [paneState, setPaneState] = usePageSlot(WorkspacePanesSlot, slotPart);

  const providerById = useMemo(
    () => new Map(providers.map((provider) => [provider.id, provider])),
    [providers],
  );

  const openPane = useCallback(
    (providerId: string, groupId?: PaneGroupId) => {
      setPaneState(openWorkspacePaneProvider(paneState, providerId, groupId));
    },
    [paneState, setPaneState],
  );

  const handlePaneChange = useCallback(
    (edit: PaneEdit) => {
      setPaneState(applyWorkspacePaneEdit(paneState, edit));
    },
    [paneState, setPaneState],
  );

  const handlePaneFocus = useCallback(
    (pane: PaneId) => {
      if (paneState.focused !== pane) {
        setPaneState({ ...paneState, focused: pane });
      }
    },
    [paneState, setPaneState],
  );

  const handlePaneClose = useCallback(
    (panes: readonly PaneId[]) => {
      setPaneState(closeWorkspacePanes(paneState, panes));
    },
    [paneState, setPaneState],
  );

  const groupEnd = useCallback(
    (groupId: PaneGroupId): ReactNode => (
      <PaneAddButton groupId={groupId} onOpenPane={openPane} providers={providers} />
    ),
    [openPane, providers],
  );

  const SurfaceComponent = activeSurface.surface.component;
  const panes = useMemo((): readonly Pane[] => {
    const returnLabel = t("returnToDefault");
    const closeLabel = t("closePane");
    const primary: Pane = {
      pane: PRIMARY_SURFACE_PANE,
      title: text(activeSurface.surface.title),
      icon: activeSurface.surface.icon,
      closable: false,
      content: (
        <PluginErrorBoundary
          fallback={(reset) => (
            <PluginErrorPanel
              dismissAttr="return"
              dismissLabel={returnLabel}
              kind="surface"
              onDismiss={onReturnDefault}
              onRetry={reset}
              pluginId={activeSurface.surface.id}
            />
          )}
          resetKey={`${activeSurface.surface.id}:${slotPart}`}
        >
          <SurfaceComponent
            goSurface={goSurface}
            inner={inner}
            onInner={onInner}
            openPane={openPane}
            slug={activeSurface.slug}
            workspace={activeWorkspace}
          />
        </PluginErrorBoundary>
      ),
    };

    const extras: Pane[] = [];
    for (const paneId of panesOf(paneState.tree)) {
      const providerId = providerIdFromPane(paneId);
      if (providerId === undefined) {
        continue;
      }
      const provider = providerById.get(providerId);
      // Gracefully omit unregistered pane providers while keeping their tree slot intact (WSP-007, P3).
      if (provider === undefined) {
        continue;
      }
      const ProviderComponent = provider.component;
      extras.push({
        pane: paneId,
        title: text(provider.title),
        icon: provider.icon,
        closable: true,
        keepMounted: provider.keepMounted,
        content: (
          <PluginErrorBoundary
            fallback={(reset) => (
              <PluginErrorPanel
                dismissAttr="close"
                dismissLabel={closeLabel}
                kind="pane"
                onDismiss={() => handlePaneClose([paneId])}
                onRetry={reset}
                pluginId={provider.id}
              />
            )}
            resetKey={`${provider.id}:${paneId}:${slotPart}`}
          >
            <ProviderComponent paneId={paneId} workspace={activeWorkspace} />
          </PluginErrorBoundary>
        ),
      });
    }

    return [primary, ...extras];
  }, [
    SurfaceComponent,
    activeSurface,
    activeWorkspace,
    goSurface,
    handlePaneClose,
    inner,
    onInner,
    onReturnDefault,
    openPane,
    paneState.tree,
    providerById,
    slotPart,
    t,
    text,
  ]);

  return (
    <div className={styles.paneHost} data-workspace-pane-host="">
      <PaneLayout
        extendIntoTitleBar
        focused={paneState.focused}
        groupEnd={groupEnd}
        onChange={handlePaneChange}
        onClose={handlePaneClose}
        onFocus={handlePaneFocus}
        panes={panes}
        tree={paneState.tree}
      />
    </div>
  );
}

function WorkspaceMainArea({
  isSettings,
  settingsTarget,
  requestedSlug,
  activeSurface,
  activeWorkspace,
  inner,
  providers,
  onReturnDefault,
  onInner,
  goSurface,
}: {
  readonly isSettings: boolean;
  readonly settingsTarget: SettingsTarget | null;
  readonly requestedSlug: string | null;
  readonly activeSurface: ResolvedSurface<WorkspaceSurface> | undefined;
  readonly activeWorkspace: WorkspaceId | null;
  readonly inner: readonly string[];
  readonly providers: readonly WorkspacePaneProvider[];
  readonly onReturnDefault: () => void;
  readonly onInner: (nextInner: readonly string[], how?: "push" | "replace") => void;
  readonly goSurface: (slug: string, nextInner?: readonly string[]) => void;
}) {
  const { t } = useMessages(messages);

  if (isSettings) {
    return (
      <div className={styles.settingsWrap} data-workspace-settings="">
        {settingsTarget === null ? (
          <p className={styles.mutedNote}>{t("settingsNoTarget")}</p>
        ) : (
          <Settings target={settingsTarget} />
        )}
      </div>
    );
  }

  if (activeSurface === undefined) {
    return <SurfaceUnavailablePanel onReturn={onReturnDefault} slug={requestedSlug ?? "ai"} />;
  }

  return (
    <ActiveSurfacePaneHost
      activeSurface={activeSurface}
      activeWorkspace={activeWorkspace}
      goSurface={goSurface}
      inner={inner}
      onInner={onInner}
      onReturnDefault={onReturnDefault}
      providers={providers}
    />
  );
}

function WorkspaceMobileDrawer({
  open,
  onClose,
  railList,
  activeWorkspace,
  isSettings,
  onSettings,
  statusItems,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly railList: ReactNode;
  readonly activeWorkspace: WorkspaceId | null;
  readonly isSettings: boolean;
  readonly onSettings: () => void;
  readonly statusItems: readonly WorkspaceStatusItem[];
}) {
  const { t } = useMessages(messages);
  return (
    <Drawer.Root
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
      open={open}
      swipeDirection="left"
    >
      <Drawer.Portal keepMounted>
        <Drawer.Backdrop />
        <Drawer.Viewport>
          <Drawer.Popup className={styles.drawerPopup} data-workspace-drawer="">
            <Drawer.Title className={styles.drawerTitle}>{t("appTitle")}</Drawer.Title>
            <div className={styles.railContent}>{railList}</div>
            <WorkspaceRailFooter
              activeWorkspace={activeWorkspace}
              collapsed={false}
              isSettings={isSettings}
              onSettings={onSettings}
              showCollapse={false}
              statusItems={statusItems}
            />
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/**
 * Standalone Pi Roam `WorkspaceApp` (`igouss.workspace.app`).
 * Operates on any standard Pi Roam Place via `Opens with`, App Switcher, or Home tile.
 */
export function WorkspaceAppView({ root, path, focus, route }: AppProps<WorkspaceRouteValue>) {
  const { t } = useMessages(messages);
  const narrow = useNarrowViewport();
  const sheet = useSheet();
  const [collapsed, setCollapsed] = usePageSlot(SidebarCollapsedSlot);

  const registeredSurfaces = useRegistry(WorkspaceSurfaces) ?? [];
  const registeredPanes = useRegistry(WorkspacePaneProviders) ?? [];
  const registeredStatus = useRegistry(WorkspaceStatusItems) ?? [];

  const resolved = useMemo(() => resolveSurfaces(registeredSurfaces), [registeredSurfaces]);
  const defaultSurface = useMemo(() => resolveDefaultSurface(resolved, "ai"), [resolved]);

  const activeWorkspace = resolveActiveWorkspace(focus, root, path);
  const settingsTarget = resolveSettingsTarget(focus, activeWorkspace);
  const isSettings = route.value.kind === "settings";

  const requestedSlug = route.value.kind === "surface" ? route.value.slug : null;
  const activeSurface =
    requestedSlug === null ? defaultSurface : resolved.bySlug.get(requestedSlug);

  const drawerOpen = sheet.isOpen("workspace-rail");
  useEffect(() => {
    if (!narrow && drawerOpen) {
      sheet.close();
    }
  }, [narrow, drawerOpen, sheet]);

  const closeDrawerIfOpen = useCallback(() => {
    if (drawerOpen) {
      sheet.close();
    }
  }, [drawerOpen, sheet]);

  const goSurface = useCallback(
    (slug: string, nextInner?: readonly string[]) => {
      closeDrawerIfOpen();
      route.go({ kind: "surface", slug }, nextInner ?? []);
    },
    [closeDrawerIfOpen, route],
  );

  const goDefault = useCallback(() => {
    closeDrawerIfOpen();
    route.go(WORKSPACE_DEFAULT_PIECE, []);
  }, [closeDrawerIfOpen, route]);

  const toggleSettings = useCallback(() => {
    closeDrawerIfOpen();
    route.go(isSettings ? WORKSPACE_DEFAULT_PIECE : WORKSPACE_SETTINGS_PIECE, []);
  }, [closeDrawerIfOpen, isSettings, route]);

  const handleInner = useCallback(
    (nextInner: readonly string[], how: "push" | "replace" = "push") => {
      const targetValue: WorkspaceRouteValue =
        activeSurface === undefined
          ? WORKSPACE_DEFAULT_PIECE
          : { kind: "surface", slug: activeSurface.slug };
      if (how === "replace") {
        route.replace(targetValue, nextInner);
      } else {
        route.go(targetValue, nextInner);
      }
    },
    [activeSurface, route],
  );

  const slotPart = activeWorkspace ?? "home";
  const [paneState, setPaneState] = usePageSlot(WorkspacePanesSlot, slotPart);
  const openPaneFromContext = useCallback(
    (providerId: string) => {
      setPaneState(openWorkspacePaneProvider(paneState, providerId));
    },
    [paneState, setPaneState],
  );

  const contextValue = useMemo<WorkspaceContextValue>(
    () => ({
      workspace: activeWorkspace,
      activeSlug: activeSurface?.slug ?? requestedSlug,
      goSurface,
      openPane: openPaneFromContext,
    }),
    [activeSurface?.slug, activeWorkspace, goSurface, openPaneFromContext, requestedSlug],
  );

  const railList = (
    <SurfaceNavList
      activeSlug={activeSurface?.slug ?? null}
      activeWorkspace={activeWorkspace}
      isSettings={isSettings}
      onSelectSurface={(slug) => goSurface(slug)}
      resolved={resolved}
    />
  );

  const headerStatus = registeredStatus.filter((item) => item.placement === "header");

  return (
    <WorkspaceContext.Provider value={contextValue}>
      <div className={styles.app} data-workspace-app={narrow ? "phone" : "desktop"}>
        {narrow ? (
          <TitleBarItem id="igouss.workspace.rail-open">
            <IconButton
              aria-label={t("openRail")}
              data-workspace-drawer-trigger=""
              density="compact"
              hierarchy="tertiary"
              onClick={() => sheet.open("workspace-rail")}
            >
              <MenuIcon />
            </IconButton>
          </TitleBarItem>
        ) : (
          <Sidebar.Root
            className={styles.sidebar}
            collapsed={collapsed}
            data-collapsed={collapsed ? "true" : "false"}
            onCollapsedChange={setCollapsed}
            render={<aside aria-label={t("railLabel")} data-workspace-sidebar="" />}
          >
            <div className={styles.titleRow} />
            <div className={styles.railHeader}>
              <span className={styles.railTitle}>{t("appTitle")}</span>
              {headerStatus.map((item) => {
                const ItemComponent = item.component;
                return (
                  <PluginErrorBoundary
                    fallback={() => null}
                    key={item.id}
                    resetKey={`${item.id}:${activeWorkspace ?? "home"}`}
                  >
                    <ItemComponent workspace={activeWorkspace} />
                  </PluginErrorBoundary>
                );
              })}
            </div>
            <div className={styles.railContent}>
              <Sidebar.Content>{railList}</Sidebar.Content>
            </div>
            <Sidebar.Footer>
              <WorkspaceRailFooter
                activeWorkspace={activeWorkspace}
                collapsed={collapsed}
                isSettings={isSettings}
                onSettings={toggleSettings}
                showCollapse
                statusItems={registeredStatus}
              />
            </Sidebar.Footer>
          </Sidebar.Root>
        )}

        <main className={styles.main} data-workspace-main="">
          <WorkspaceMainArea
            activeSurface={activeSurface}
            activeWorkspace={activeWorkspace}
            goSurface={goSurface}
            inner={route.inner}
            isSettings={isSettings}
            onInner={handleInner}
            onReturnDefault={goDefault}
            providers={registeredPanes}
            requestedSlug={requestedSlug}
            settingsTarget={settingsTarget}
          />
        </main>

        {narrow ? (
          <WorkspaceMobileDrawer
            activeWorkspace={activeWorkspace}
            isSettings={isSettings}
            onClose={sheet.close}
            onSettings={toggleSettings}
            open={drawerOpen}
            railList={railList}
            statusItems={registeredStatus}
          />
        ) : null}
      </div>
    </WorkspaceContext.Provider>
  );
}
