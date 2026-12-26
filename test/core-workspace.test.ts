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
  parseWorkspacePiece,
  WORKSPACE_DEFAULT_ROUTE,
  WORKSPACE_SETTINGS_ROUTE,
  type WorkspaceRoute,
} from "../core/workspace-route.ts";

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
      "~ok//empty",
      "/~ai",
      "~ai/",
      "~ok/has?query=1",
      "~ok/has#hash",
      "~ok/has%20space",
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
    ];

    const routes: WorkspaceRoute[] = [WORKSPACE_DEFAULT_ROUTE, WORKSPACE_SETTINGS_ROUTE];
    for (const slug of slugs) {
      for (const inner of innerSamples) {
        routes.push({ kind: "surface", slug, inner });
      }
    }

    for (const route of routes) {
      const formatted = formatWorkspacePiece(route);
      const reparsed = parseWorkspacePiece(formatted);
      assert.deepEqual(reparsed, route, `round-trip failed for "${formatted}"`);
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
});
