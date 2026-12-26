/** covers: WSP-001, WSP-002, WSP-003, WSP-004, WSP-006, WSP-007, WSP-020, WSP-042, WSP-080, INV-WSP-3, P3 */
import assert from "node:assert/strict";
import { it } from "node:test";
import { Button } from "@earendil-works/elanor-react";
import { defineFacet, plugin, Translations } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import {
  BuildIcon,
  CalendarMonthIcon,
  CodeIcon,
  componentOf,
  PageView,
  usePageView,
} from "@earendil-works/pi-roam/v1/web";
import { type PaneId, paneTree } from "@earendil-works/pi-roam/v1/web/layout";
import {
  type SandboxLauncherProps,
  SandboxLauncherToken,
  WorkspacePaneProviders,
  WorkspaceStatusItems,
  WorkspaceSurfaces,
} from "../contract.web.ts";
import { WorkspaceApp } from "../plugin.ts";
import { PRIMARY_SURFACE_PANE, WorkspacePanesSlot } from "../workspace-panes.ts";

const mockPlugin = plugin("igouss.mock-ext");
const mockMessages = mockPlugin.messages({
  en: {
    ideTitle: "Web IDE",
    ciTitle: "CI/CD",
    journalTitle: "Journal",
    brokenSurfaceTitle: "Broken Surface",
    brokenPaneTitle: "Broken Pane",
    healthyTitle: "Healthy Surface",
  },
});

function ShownPage() {
  return <PageView current page={usePageView()} />;
}

function MockSandboxPicker({ onResolved }: SandboxLauncherProps) {
  return (
    <div data-mock-sandbox-picker="">
      <Button
        data-mock-pick-sandbox=""
        density="compact"
        hierarchy="primary"
        onClick={() =>
          onResolved({
            machine: "gondolin-base-dev" as MachineId,
            folder: "/workspace",
          })
        }
      >
        Pick forked sandbox
      </Button>
    </div>
  );
}

function ThrowingSurface(): never {
  throw new Error("simulated surface render failure");
}

function ThrowingPane(): never {
  throw new Error("simulated pane render failure");
}

function ThrowingWidget(): never {
  throw new Error("simulated widget render failure");
}

const dropInFacet = defineFacet((_host, self) => {
  self.contribute(Translations, mockMessages.translations);
  self.contribute(WorkspaceSurfaces, [
    {
      id: "igouss.web-ide.ide",
      slug: "ide",
      capability: "code",
      scope: "place",
      section: "build",
      order: 20,
      title: mockMessages.message("ideTitle"),
      icon: CodeIcon,
      component: ({ workspace }) => (
        <div data-mock-surface="ide">{`IDE surface for ${workspace ?? "home"}`}</div>
      ),
    },
    {
      id: "igouss.cicd.ci",
      slug: "ci",
      capability: "ci",
      scope: "place",
      section: "build",
      order: 30,
      title: mockMessages.message("ciTitle"),
      icon: BuildIcon,
      component: () => <div data-mock-surface="ci">CI pipelines ready</div>,
    },
    {
      id: "igouss.journal.journal",
      slug: "journal",
      capability: "journal",
      scope: "global",
      section: "work",
      order: 30,
      title: mockMessages.message("journalTitle"),
      icon: CalendarMonthIcon,
      component: () => <div data-mock-surface="journal">Global daily journal</div>,
    },
  ]);
});

const brokenPluginFacet = defineFacet((_host, self) => {
  self.contribute(Translations, mockMessages.translations);
  self.contribute(WorkspaceSurfaces, [
    {
      id: "igouss.broken.crash",
      slug: "crash",
      scope: "place",
      section: "build",
      order: 40,
      title: mockMessages.message("brokenSurfaceTitle"),
      icon: BuildIcon,
      component: ThrowingSurface,
    },
    {
      id: "igouss.broken.healthy",
      slug: "healthy",
      scope: "place",
      section: "build",
      order: 50,
      title: mockMessages.message("healthyTitle"),
      icon: CodeIcon,
      badge: ThrowingWidget,
      component: () => <div data-mock-surface="healthy">Healthy surface alive</div>,
    },
  ]);
  self.contribute(WorkspacePaneProviders, [
    {
      id: "igouss.broken.pane",
      title: mockMessages.message("brokenPaneTitle"),
      icon: BuildIcon,
      component: ThrowingPane,
    },
  ]);
  self.contribute(WorkspaceStatusItems, [
    {
      id: "igouss.broken.footer-status",
      order: 10,
      placement: "rail-footer",
      component: ThrowingWidget,
    },
    {
      id: "igouss.broken.header-status",
      order: 10,
      placement: "header",
      component: ThrowingWidget,
    },
  ]);
});

it("opens a standard Pi Roam Place in WorkspaceApp and docks a pane in native PaneLayout", async () => {
  const page = await componentPage({
    as: "owner",
    address: (world) => `/w/${world.pi}/${world.team}?app=${WorkspaceApp}`,
  });
  page.render(<ShownPage />);

  await page.screen.findByText("AI Workspace");
  assert.ok(
    document.querySelector('[data-workspace-app="desktop"]') !== null,
    "expected desktop WorkspaceApp frame",
  );
  assert.ok(
    document.querySelector("[data-workspace-sidebar]") !== null,
    "expected persistent workspace sidebar",
  );
  assert.ok(
    document.querySelector('[data-workspace-sandbox-launcher="fallback"]') !== null,
    "expected default SandboxLauncherToken fallback when igouss.gondolin is disabled",
  );

  // Open the built-in dockable inspector pane via native PaneLayout.
  const openInspector = document.querySelector<HTMLButtonElement>(
    '[data-workspace-open-pane="igouss.workspace.inspector"]',
  );
  assert.ok(openInspector !== null, "expected open inspector button");
  await page.user.click(openInspector);

  await page.screen.findByText("Workspace Context");
  assert.ok(
    document.querySelector('[data-workspace-pane="igouss.workspace.inspector"]') !== null,
    "expected inspector pane mounted inside PaneLayout",
  );
  assert.ok(
    (document.body.textContent ?? "").includes(page.team),
    "expected inspector pane to show active standard Place ID via WorkspaceContext",
  );
  assert.equal(page.errors.length, 0, `unexpected errors: ${JSON.stringify(page.errors)}`);
});

it("keeps persistent rail mounted on ~settings and renders SurfaceUnavailable for unregistered ~gui", async () => {
  const page = await componentPage({
    as: "owner",
    address: (world) => `/w/${world.pi}/${world.team}/-/~gui?app=${WorkspaceApp}`,
  });
  page.render(<ShownPage />);

  await page.screen.findByText("Surface unavailable: ~gui");
  assert.ok(
    document.querySelector('[data-workspace-surface-unavailable="gui"]') !== null,
    "expected SurfaceUnavailable notice for missing ~gui surface",
  );
  assert.ok(
    document.querySelector("[data-workspace-sidebar]") !== null,
    "expected persistent rail to stay mounted",
  );

  // One-click return to default AI surface.
  const returnBtn = document.querySelector<HTMLButtonElement>("[data-workspace-return-default]");
  assert.ok(returnBtn !== null, "expected Return to AI button");
  await page.user.click(returnBtn);
  await page.screen.findByText("AI Workspace");

  // Navigate to inline Settings face (~settings) while keeping the persistent rail mounted.
  const settingsBtn = document.querySelector<HTMLButtonElement>("[data-workspace-settings-button]");
  assert.ok(settingsBtn !== null, "expected Settings rail button");
  await page.user.click(settingsBtn);
  await page.loaded();

  assert.ok(
    document.querySelector("[data-workspace-settings]") !== null,
    "expected inline workspace Settings container",
  );
  assert.ok(
    document.querySelector("[data-workspace-sidebar]") !== null,
    "expected persistent rail to remain mounted on ~settings",
  );
  assert.equal(page.errors.length, 0, `unexpected errors: ${JSON.stringify(page.errors)}`);
});

it("mounts drop-in surfaces, replaced SandboxLauncherToken, and hides disabled panes without errors", async () => {
  const page = await componentPage({
    as: "owner",
    address: (world) => `/w/${world.pi}/${world.team}?app=${WorkspaceApp}`,
    facets: [{ name: "igouss.mock-ext", facet: dropInFacet }],
    components: [componentOf(SandboxLauncherToken, MockSandboxPicker, { replaces: true })],
  });

  // Pre-seed a persisted PaneLayout tree referencing a disabled plugin pane ("igouss.wayland-gui.preview").
  const missingPane = "provider:igouss.wayland-gui.preview" as PaneId;
  const seededTree = paneTree([PRIMARY_SURFACE_PANE, missingPane]);
  const slotStorageKey = `pi-roam:${page.person}:${WorkspacePanesSlot.name}:v1:${page.team}`;
  window.localStorage.setItem(
    slotStorageKey,
    JSON.stringify({ tree: seededTree, focused: PRIMARY_SURFACE_PANE }),
  );

  page.render(<ShownPage />);

  await page.screen.findByText("AI Workspace");
  assert.ok(
    document.querySelector("[data-mock-sandbox-picker]") !== null,
    "expected replaced SandboxLauncherToken component to render",
  );
  assert.ok(
    document.querySelector('[data-workspace-surface-id="igouss.web-ide.ide"]') !== null,
    "expected drop-in Web IDE surface in rail",
  );
  assert.ok(
    document.querySelector('[data-workspace-surface-id="igouss.cicd.ci"]') !== null,
    "expected drop-in CI/CD surface in rail",
  );
  const journalBtn = document.querySelector<HTMLButtonElement>(
    '[data-workspace-surface-id="igouss.journal.journal"]',
  );
  assert.ok(journalBtn !== null, "expected drop-in Journal surface in rail");
  assert.equal(journalBtn.getAttribute("data-workspace-scope"), "global");

  // Exercise replaced SandboxLauncherToken callback.
  const pickBtn = document.querySelector<HTMLButtonElement>("[data-mock-pick-sandbox]");
  assert.ok(pickBtn !== null, "expected Pick forked sandbox button");
  await page.user.click(pickBtn);
  await page.screen.findByText("Target selected: gondolin-base-dev · /workspace");

  // Switch to drop-in Journal surface and verify it renders cleanly.
  await page.user.click(journalBtn);
  await page.screen.findByText("Global daily journal");

  // Switch to drop-in Web IDE surface and verify active Place propagates.
  const ideBtn = document.querySelector<HTMLButtonElement>(
    '[data-workspace-surface-id="igouss.web-ide.ide"]',
  );
  assert.ok(ideBtn !== null, "expected Web IDE rail button");
  await page.user.click(ideBtn);
  await page.screen.findByText(`IDE surface for ${page.team}`);

  assert.equal(page.errors.length, 0, `unexpected errors: ${JSON.stringify(page.errors)}`);
});

it("contains render throws from contributed surfaces, panes, badges, and status widgets", async () => {
  const page = await componentPage({
    as: "owner",
    expectErrors: "fault containment test intentionally throws from mock plugin components",
    address: (world) => `/w/${world.pi}/${world.team}?app=${WorkspaceApp}`,
    facets: [{ name: "igouss.broken-ext", facet: brokenPluginFacet }],
  });
  page.render(<ShownPage />);

  // Throwing badge and rail header/footer status widgets must not unmount the shell or rail.
  await page.screen.findByText("AI Workspace");
  assert.ok(
    document.querySelector("[data-workspace-sidebar]") !== null,
    "expected persistent rail to survive throwing badge and status widgets",
  );

  // Navigating to a throwing surface isolates the error and offers recovery back to AI.
  const brokenSurfaceBtn = document.querySelector<HTMLButtonElement>(
    '[data-workspace-surface-id="igouss.broken.crash"]',
  );
  assert.ok(brokenSurfaceBtn !== null, "expected broken surface rail button");
  await page.user.click(brokenSurfaceBtn);

  await page.screen.findByText("Surface failed to render: igouss.broken.crash");
  assert.ok(
    document.querySelector('[data-workspace-plugin-error="igouss.broken.crash"]') !== null,
    "expected isolated surface error panel",
  );
  assert.ok(
    document.querySelector("[data-workspace-sidebar]") !== null,
    "expected persistent rail to stay mounted after surface crash",
  );

  const returnBtn = document.querySelector<HTMLButtonElement>(
    '[data-workspace-plugin-dismiss="return"]',
  );
  assert.ok(returnBtn !== null, "expected Return to AI button on surface error panel");
  await page.user.click(returnBtn);
  await page.screen.findByText("AI Workspace");

  // Opening a throwing dockable pane isolates the pane failure without unmounting AI or the rail.
  const openBrokenPane = document.querySelector<HTMLButtonElement>(
    '[data-workspace-open-pane="igouss.broken.pane"]',
  );
  assert.ok(openBrokenPane !== null, "expected button to open broken pane provider");
  await page.user.click(openBrokenPane);

  await page.screen.findByText("Pane failed to render: igouss.broken.pane");
  assert.ok(
    document.querySelector('[data-workspace-plugin-error="igouss.broken.pane"]') !== null,
    "expected isolated pane error panel",
  );
  assert.ok(
    document.querySelector("[data-workspace-sidebar]") !== null,
    "expected persistent rail to stay mounted after pane crash",
  );

  const closeBtn = document.querySelector<HTMLButtonElement>(
    '[data-workspace-plugin-dismiss="close"]',
  );
  assert.ok(closeBtn !== null, "expected Close pane button on pane error panel");
  await page.user.click(closeBtn);
  await page.screen.findByText("AI Workspace");
  assert.equal(
    document.querySelector('[data-workspace-plugin-error="igouss.broken.pane"]'),
    null,
    "expected closed broken pane to unmount cleanly",
  );
});

it("uses a keepMounted drawer on narrow phone viewports without React errors", async () => {
  const page = await componentPage({
    as: "owner",
    viewport: { width: 390, height: 844, phone: true },
    address: (world) => `/w/${world.pi}/${world.team}?app=${WorkspaceApp}`,
  });
  page.render(<ShownPage />);

  await page.screen.findByText("AI Workspace");
  assert.ok(
    document.querySelector('[data-workspace-app="phone"]') !== null,
    "expected narrow phone layout",
  );
  assert.ok(
    document.querySelector("[data-workspace-drawer]") !== null,
    "expected keepMounted drawer popup in DOM",
  );
  assert.equal(page.errors.length, 0, `unexpected errors: ${JSON.stringify(page.errors)}`);
});
