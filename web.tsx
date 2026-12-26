import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { AppsIcon, appView, Components, componentOf } from "@earendil-works/pi-roam/v1/web";
import { homePart } from "@earendil-works/pi-roam/v1/web/home";
import {
  AI_WORKSPACE_SURFACE,
  WORKSPACE_INSPECTOR_PANE,
  WorkspaceHomeTile,
} from "./builtin-surfaces.tsx";
import {
  SandboxLauncherToken,
  WorkspaceLauncherActions,
  WorkspacePaneProviders,
  WorkspaceStatusItems,
  WorkspaceSurfaces,
} from "./contract.web.ts";
import { DefaultSandboxLauncher } from "./default-sandbox-launcher.tsx";
import { messages } from "./messages.ts";
import { WorkspaceApp, workspacePlugin } from "./plugin.ts";
import {
  composeLauncherActions,
  composePaneProviders,
  composeStatusItems,
  composeSurfaces,
} from "./registries.ts";
import { WorkspaceAppView } from "./workspace-app.tsx";
import { WORKSPACE_SETTINGS_PIECE, workspaceRouteShape } from "./workspace-route.ts";

export default defineFacet((host, self) => {
  host.serve(WorkspaceSurfaces, { compose: composeSurfaces });
  host.serve(WorkspacePaneProviders, { compose: composePaneProviders });
  host.serve(WorkspaceStatusItems, { compose: composeStatusItems });
  host.serve(WorkspaceLauncherActions, { compose: composeLauncherActions });

  appView(self, {
    id: WorkspaceApp,
    title: messages.message("appTitle"),
    icon: AppsIcon,
    component: WorkspaceAppView,
    route: workspaceRouteShape,
    settingsPiece: WORKSPACE_SETTINGS_PIECE,
    extendIntoTitleBar: true,
  });

  homePart(self, {
    slot: "tile",
    part: workspacePlugin.id("home-tile"),
    component: WorkspaceHomeTile,
  });

  self.contribute(Components, [componentOf(SandboxLauncherToken, DefaultSandboxLauncher)]);
  self.contribute(WorkspaceSurfaces, [AI_WORKSPACE_SURFACE]);
  self.contribute(WorkspacePaneProviders, [WORKSPACE_INSPECTOR_PANE]);
  self.contribute(Translations, messages.translations);
});
