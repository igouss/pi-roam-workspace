import { workspacePlugin } from "./plugin.ts";

/** Localized UI strings for `igouss.workspace`. */
export const messages = workspacePlugin.messages({
  en: {
    appTitle: "Workspace",
    railLabel: "Workspace navigation",
    openRail: "Open navigation",
    collapseRail: "Collapse sidebar",
    expandRail: "Expand sidebar",
    sectionWork: "Work",
    sectionBuild: "Build",
    sectionInfra: "Infra",
    scopePlace: "Place",
    scopeGlobal: "Global",
    settings: "Settings",
    home: "Home",
    surfaceUnavailableTitle: "Surface unavailable",
    surfaceUnavailableBody:
      "The requested surface is not currently registered or its plugin is disabled.",
    returnToDefault: "Return to AI",
    addPane: "Add pane",
    noAvailablePanes: "No additional panes registered.",
    aiSurfaceTitle: "AI",
    aiSurfaceHeading: "AI Workspace",
    aiSurfaceDescription:
      "Start an AI session in a local folder or isolated sandbox, or dock additional panes alongside this view.",
    aiNoPlaceHint:
      "Open any standard Pi Roam Place in Workspace to configure its launch target and settings.",
    inspectorPaneTitle: "Workspace Inspector",
    inspectorPaneHeading: "Workspace Context",
    inspectorActivePlace: "Active place",
    inspectorActiveSurface: "Active surface",
    inspectorNone: "Home (no place selected)",
    inspectorRegisteredSurfaces: "Registered surfaces",
    inspectorRegisteredPanes: "Registered pane providers",
    launcherLabel: "Launch target",
    launcherReady: "Target selected",
    launcherFallbackHint: "Choose a machine and folder to launch your session.",
    settingsNoTarget: "Select a Pi Roam Place to inspect its settings.",
    pluginErrorSurfaceTitle: "Surface failed to render",
    pluginErrorPaneTitle: "Pane failed to render",
    pluginErrorBody:
      "This plugin encountered a render error. The workspace rail and other panes remain unaffected.",
    retry: "Retry",
    closePane: "Close pane",
  },
});
