/** covers: WSP-002, WSP-003, WSP-005, WSP-080, INV-WSP-1, INV-WSP-2, P1, P2 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isValidNamespacedId,
  isValidSurfaceSlug,
  resolveDefaultSurface,
  resolveSurfaces,
  type SurfaceDescriptor,
  type SurfaceScope,
  type SurfaceSection,
} from "../core/surface-registry.ts";
import {
  formatWorkspacePiece,
  formatWorkspaceSegments,
  parseWorkspacePiece,
  parseWorkspaceSegments,
  WORKSPACE_DEFAULT_ROUTE,
  WORKSPACE_SETTINGS_ROUTE,
  type WorkspaceRoute,
} from "../core/workspace-route.ts";
import { composeLauncherActions, composePaneProviders, composeStatusItems } from "../registries.ts";

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    Object.freeze(value);
    for (const entry of Object.values(value as Record<string, unknown>)) {
      deepFreeze(entry);
    }
  }
  return value;
}

function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
  const copy = [...items];
  let state = seed >>> 0;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const temp = copy[i];
    const swap = copy[j];
    if (temp !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = temp;
    }
  }
  return copy;
}

describe("core/workspace-route", () => {
  it("parses default, settings, and surface routes with inner segments", () => {
    assert.deepEqual(parseWorkspacePiece(""), WORKSPACE_DEFAULT_ROUTE);
    assert.deepEqual(parseWorkspacePiece("~settings"), WORKSPACE_SETTINGS_ROUTE);
    assert.deepEqual(parseWorkspacePiece("~ai"), { kind: "surface", slug: "ai", inner: [] });
    assert.deepEqual(parseWorkspacePiece("~kanban/card/42"), {
      kind: "surface",
      slug: "kanban",
      inner: ["card", "42"],
    });
    assert.deepEqual(parseWorkspacePiece("~code/My%20File.md/%5Bid%5D.tsx/caf%C3%A9.ts"), {
      kind: "surface",
      slug: "code",
      inner: ["My File.md", "[id].tsx", "café.ts"],
    });
    assert.deepEqual(parseWorkspaceSegments(["~code", "My Notes.md", "[id].tsx", "100%"]), {
      kind: "surface",
      slug: "code",
      inner: ["My Notes.md", "[id].tsx", "100%"],
    });
  });

  it("rejects malformed pieces, traversal segments, and reserved collisions without throwing", () => {
    const invalidPieces = [
      "~bad/../../??",
      "~settings/extra",
      "ai",
      "settings",
      "~",
      "~UPPER",
      "~bad_slug",
      "~-leading",
      "~trailing-",
      "~double--dash",
      "~ok/.",
      "~ok/..",
      "~ok/%2E%2E",
      "~ok/has%2Fslash",
      "~ok/has%5Cbackslash",
      "~ok/has%00null",
      "~ok//empty",
      "/~ai",
      "~ai/",
      "~ok/has?query=1",
      "~ok/has#hash",
      "~ok/has%ZZbad",
      "~ok/has space",
    ];
    for (const piece of invalidPieces) {
      assert.equal(parseWorkspacePiece(piece), undefined, `expected undefined for "${piece}"`);
    }
  });

  it("satisfies round-trip property P1 for all valid WorkspaceRoute values", () => {
    const slugs = ["ai", "code", "kanban", "terminals", "gui", "web-ide", "ci-2"];
    const innerSamples: readonly (readonly string[])[] = [
      [],
      ["index"],
      ["card", "123"],
      ["src", "core", "surface-registry.ts"],
      ["session:main", "item_1"],
      ["My Notes.md", "[id].tsx", "café.ts", "100%"],
    ];

    const routes: WorkspaceRoute[] = [WORKSPACE_DEFAULT_ROUTE, WORKSPACE_SETTINGS_ROUTE];
    for (const slug of slugs) {
      for (const inner of innerSamples) {
        routes.push({ kind: "surface", slug, inner });
      }
    }

    for (const route of routes) {
      const frozenRoute = deepFreeze(route);
      const formatted = formatWorkspacePiece(frozenRoute);
      const reparsed = parseWorkspacePiece(formatted);
      assert.deepEqual(reparsed, frozenRoute, `round-trip failed for "${formatted}"`);
      const frozenSegments = deepFreeze(formatWorkspaceSegments(frozenRoute));
      assert.deepEqual(parseWorkspaceSegments(frozenSegments), frozenRoute);
    }
  });
});

describe("core/surface-registry", () => {
  it("groups by section (work, build, infra), sorts by (order, id), and preserves scope metadata", () => {
    const registered: readonly SurfaceDescriptor[] = [
      { id: "igouss.wayland-gui.gui", slug: "gui", section: "infra", scope: "global", order: 20 },
      { id: "igouss.workspace.code", slug: "code", section: "build", scope: "place", order: 10 },
      { id: "igouss.workspace.kanban", slug: "kanban", section: "work", scope: "place", order: 20 },
      {
        id: "igouss.workspace.terminals",
        slug: "terminals",
        section: "infra",
        scope: "global",
        order: 10,
      },
      { id: "igouss.workspace.ai", slug: "ai", section: "work", scope: "place", order: 10 },
    ];

    const resolved = resolveSurfaces(registered);
    assert.equal(resolved.warnings.length, 0);
    assert.deepEqual(
      resolved.bySection.work.map((item) => item.slug),
      ["ai", "kanban"],
    );
    assert.deepEqual(
      resolved.bySection.build.map((item) => item.slug),
      ["code"],
    );
    assert.deepEqual(
      resolved.bySection.infra.map((item) => item.slug),
      ["terminals", "gui"],
    );
    assert.equal(resolved.bySlug.get("ai")?.surface.scope, "place");
    assert.equal(resolved.bySlug.get("terminals")?.surface.scope, "global");
    assert.equal(resolveDefaultSurface(resolved)?.slug, "ai");
  });

  it("keeps coexisting capability providers accessible and honors preferredSurfaceByCapability", () => {
    const registered: readonly SurfaceDescriptor[] = [
      {
        id: "igouss.workspace.code",
        slug: "code",
        capability: "code",
        section: "build",
        scope: "place",
        order: 10,
      },
      {
        id: "igouss.web-ide.ide",
        slug: "ide",
        capability: "code",
        section: "build",
        scope: "place",
        order: 20,
      },
    ];

    const resolved = resolveSurfaces(registered, {
      preferredSurfaceByCapability: { code: "igouss.web-ide.ide" },
    });

    assert.equal(resolved.warnings.length, 0);
    assert.ok(resolved.bySlug.has("code"));
    assert.ok(resolved.bySlug.has("ide"));
    assert.equal(resolved.byCapability.get("code")?.length, 2);
    assert.equal(resolved.preferredByCapability.get("code")?.surface.id, "igouss.web-ide.ide");

    // When preferred capability provider is disabled/absent, fall back to the highest-priority surface.
    const fallback = resolveSurfaces(registered, {
      preferredSurfaceByCapability: { code: "igouss.disabled.ide" },
    });
    assert.equal(fallback.preferredByCapability.get("code")?.surface.id, "igouss.workspace.code");
  });

  it("deterministically disambiguates duplicate slugs without silently dropping plugins", () => {
    const registered: readonly SurfaceDescriptor[] = [
      { id: "igouss.workspace.code", slug: "code", section: "build", scope: "place", order: 10 },
      { id: "acme.editor.code", slug: "code", section: "build", scope: "place", order: 20 },
      {
        id: "acme.editor.code-2",
        slug: "acme-editor-code",
        section: "build",
        scope: "place",
        order: 30,
      },
    ];

    const resolved = resolveSurfaces(registered);
    assert.equal(resolved.ordered.length, 3);
    assert.equal(resolved.byId.get("igouss.workspace.code")?.slug, "code");
    assert.equal(resolved.byId.get("acme.editor.code")?.slug, "acme-editor-code");
    assert.equal(resolved.byId.get("acme.editor.code")?.disambiguated, true);
    assert.equal(resolved.byId.get("acme.editor.code-2")?.slug, "acme-editor-code-2");
    assert.equal(resolved.warnings.filter((w) => w.kind === "duplicate-slug").length, 2);
  });

  it("satisfies invariant P2 on malformed and duplicate registrations without throwing", () => {
    assert.equal(isValidNamespacedId("igouss.workspace.ai"), true);
    assert.equal(isValidNamespacedId("bare"), false);
    assert.equal(isValidSurfaceSlug("ai"), true);
    assert.equal(isValidSurfaceSlug("settings"), false);

    const adversarial: readonly SurfaceDescriptor[] = [
      { id: "bare", slug: "bare", section: "work", scope: "place", order: 1 },
      { id: "igouss.workspace.ai", slug: "ai", section: "work", scope: "place", order: 10 },
      { id: "igouss.workspace.ai", slug: "ai-dup", section: "work", scope: "place", order: 11 },
      { id: "igouss.bad.settings", slug: "settings", section: "work", scope: "place", order: 5 },
      { id: "igouss.bad.slug", slug: "Bad_Slug!", section: "work", scope: "place", order: 5 },
      {
        id: "igouss.bad.section",
        slug: "bad-sec",
        section: "unknown" as SurfaceSection,
        scope: "place",
        order: 5,
      },
      {
        id: "igouss.bad.scope",
        slug: "bad-scope",
        section: "work",
        scope: "cosmic" as SurfaceScope,
        order: 5,
      },
      {
        id: "igouss.bad.order",
        slug: "bad-ord",
        section: "work",
        scope: "place",
        order: Number.NaN,
      },
      { id: "igouss.extra.a", slug: "ai", section: "work", scope: "global", order: 10 },
      { id: "igouss.extra.b", slug: "ai", section: "infra", scope: "global", order: 1 },
    ];

    const resolved = resolveSurfaces(adversarial);
    const ids = resolved.ordered.map((item) => item.surface.id);
    const slugs = resolved.ordered.map((item) => item.slug);
    assert.equal(new Set(ids).size, ids.length, "resolved IDs must be unique");
    assert.equal(new Set(slugs).size, slugs.length, "resolved slugs must be unique");
    assert.equal(resolved.byId.size, resolved.ordered.length);
    assert.equal(resolved.bySlug.size, resolved.ordered.length);
    assert.ok(resolved.warnings.length >= 7);
  });

  it("is permutation-invariant and never mutates deep-frozen inputs", () => {
    const base: readonly SurfaceDescriptor[] = deepFreeze([
      {
        id: "igouss.workspace.ai",
        slug: "ai",
        capability: "ai",
        section: "work",
        scope: "place",
        order: 10,
      },
      {
        id: "igouss.workspace.code",
        slug: "code",
        capability: "code",
        section: "build",
        scope: "place",
        order: 10,
      },
      {
        id: "acme.editor.code",
        slug: "code",
        capability: "code",
        section: "build",
        scope: "place",
        order: 20,
      },
      {
        id: "acme.editor.code-2",
        slug: "acme-editor-code",
        capability: "code",
        section: "build",
        scope: "place",
        order: 30,
      },
      {
        id: "igouss.wayland-gui.gui",
        slug: "gui",
        capability: "gui",
        section: "infra",
        scope: "global",
        order: 20,
      },
      { id: "bare", slug: "bare", section: "work", scope: "place", order: 1 },
      { id: "igouss.bad.settings", slug: "settings", section: "work", scope: "place", order: 5 },
    ]);
    const preferences = deepFreeze({
      preferredSurfaceByCapability: { code: "acme.editor.code" },
    });

    const baseline = resolveSurfaces(base, preferences);
    const baselineSnapshot = {
      ordered: baseline.ordered.map((i) => ({
        id: i.surface.id,
        slug: i.slug,
        d: i.disambiguated,
      })),
      slugs: [...baseline.bySlug.keys()],
      preferred: [...baseline.preferredByCapability.entries()].map(([cap, item]) => [
        cap,
        item.surface.id,
      ]),
      warnings: baseline.warnings,
    };

    const permutations = [
      [...base].reverse(),
      deterministicShuffle(base, 1),
      deterministicShuffle(base, 42),
      deterministicShuffle(base, 999),
      deterministicShuffle(base, 1337),
    ];

    for (const perm of permutations) {
      const next = resolveSurfaces(deepFreeze(perm), preferences);
      const snapshot = {
        ordered: next.ordered.map((i) => ({ id: i.surface.id, slug: i.slug, d: i.disambiguated })),
        slugs: [...next.bySlug.keys()],
        preferred: [...next.preferredByCapability.entries()].map(([cap, item]) => [
          cap,
          item.surface.id,
        ]),
        warnings: next.warnings,
      };
      assert.deepEqual(snapshot, baselineSnapshot);
    }
  });
});

describe("registries permutation invariance", () => {
  it("composes pane providers, status items, and launcher actions identically regardless of plugin load order", () => {
    const stubIcon = () => null;
    const stubPaneComponent = () => null;
    const stubStatusComponent = () => null;
    const stubTitle = { key: "k", plugin: "igouss.test" } as unknown as Parameters<
      typeof composePaneProviders
    >[0][number]["value"][number]["title"];
    const noopCtx = { report: () => undefined } as unknown as Parameters<
      typeof composePaneProviders
    >[1];

    const paneTable = [
      {
        plugin: "igouss.z",
        version: 1,
        value: [
          {
            id: "igouss.z.pane",
            title: stubTitle,
            icon: stubIcon,
            component: stubPaneComponent,
          },
        ],
      },
      {
        plugin: "igouss.a",
        version: 1,
        value: [
          {
            id: "igouss.a.pane",
            title: stubTitle,
            icon: stubIcon,
            component: stubPaneComponent,
          },
        ],
      },
      {
        plugin: "igouss.m",
        version: 1,
        value: [
          {
            id: "igouss.m.pane",
            title: stubTitle,
            icon: stubIcon,
            component: stubPaneComponent,
          },
        ],
      },
    ];

    const statusTable = [
      {
        plugin: "igouss.z",
        version: 1,
        value: [
          {
            id: "igouss.z.status",
            order: 10,
            placement: "rail-footer" as const,
            component: stubStatusComponent,
          },
        ],
      },
      {
        plugin: "igouss.a",
        version: 1,
        value: [
          {
            id: "igouss.a.status",
            order: 10,
            placement: "rail-footer" as const,
            component: stubStatusComponent,
          },
        ],
      },
      {
        plugin: "igouss.b",
        version: 1,
        value: [
          {
            id: "igouss.b.status",
            order: 5,
            placement: "header" as const,
            component: stubStatusComponent,
          },
        ],
      },
    ];

    const actionTable = [
      {
        plugin: "igouss.z",
        version: 1,
        value: [
          {
            id: "igouss.z.run",
            group: "build" as const,
            title: stubTitle,
            icon: stubIcon,
            run: () => undefined,
          },
        ],
      },
      {
        plugin: "igouss.a",
        version: 1,
        value: [
          {
            id: "igouss.a.run",
            group: "work" as const,
            title: stubTitle,
            icon: stubIcon,
            run: () => undefined,
          },
        ],
      },
    ];

    const expectedPanes = composePaneProviders(paneTable, noopCtx).map((p) => p.id);
    const expectedStatus = composeStatusItems(statusTable, noopCtx).map((s) => s.id);
    const expectedActions = composeLauncherActions(actionTable, noopCtx).map((a) => a.id);

    for (const seed of [1, 7, 42, 99]) {
      assert.deepEqual(
        composePaneProviders(deterministicShuffle(paneTable, seed), noopCtx).map((p) => p.id),
        expectedPanes,
      );
      assert.deepEqual(
        composeStatusItems(deterministicShuffle(statusTable, seed), noopCtx).map((s) => s.id),
        expectedStatus,
      );
      assert.deepEqual(
        composeLauncherActions(deterministicShuffle(actionTable, seed), noopCtx).map((a) => a.id),
        expectedActions,
      );
    }
  });
});
