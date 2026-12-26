import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const CHECK_DOCS = resolve(HERE, "check-docs.mjs");

function withFixture(files, fn) {
  const root = mkdtempSync(join(tmpdir(), "pi-roam-workspace-docs-"));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const target = join(root, rel);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content, "utf8");
    }
    return fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function runCheck(root) {
  return spawnSync(process.execPath, [CHECK_DOCS, "--root", root], { encoding: "utf8" });
}

const VALID_ADR = `# Example Decision

- **Status:** Accepted
- **Date:** 2026-12-26

## Decision

Keep only current ADRs.

## Revisit When

Requirements change.

## Trade-offs

| Dimension | A | B |
| :--- | :--- | :--- |
| Clarity | High | Low |
`;

test("rejects Superseded/Deprecated ADR tombstones (doc::adr_metadata)", () => {
  const superseded = VALID_ADR.replace("Accepted", "Superseded");
  withFixture(
    {
      "docs/adr/old-decision.md": superseded,
      "ARCHITECTURE.md": "- [adr:old-decision](docs/adr/old-decision.md)\n",
      "spec/README.md": "- [adr:old-decision](../docs/adr/old-decision.md)\n",
    },
    (root) => {
      const res = runCheck(root);
      assert.notEqual(res.status, 0);
      assert.match(res.stderr, /doc::adr_metadata/);
    },
  );
});

test("rejects numbered D<N>- ADR filenames (doc::adr_metadata)", () => {
  withFixture(
    {
      "docs/adr/D1-numbered.md": VALID_ADR,
      "ARCHITECTURE.md": "- [D1](docs/adr/D1-numbered.md)\n",
      "spec/README.md": "- [D1](../docs/adr/D1-numbered.md)\n",
    },
    (root) => {
      const res = runCheck(root);
      assert.notEqual(res.status, 0);
      assert.match(res.stderr, /doc::adr_metadata/);
    },
  );
});

test("rejects broken relative Markdown links (doc::broken_link)", () => {
  withFixture(
    {
      "docs/adr/example-decision.md": VALID_ADR,
      "ARCHITECTURE.md":
        "- [adr:example-decision](docs/adr/example-decision.md)\n- [Ghost](does-not-exist.md)\n",
      "spec/README.md": "- [adr:example-decision](../docs/adr/example-decision.md)\n",
    },
    (root) => {
      const res = runCheck(root);
      assert.notEqual(res.status, 0);
      assert.match(res.stderr, /doc::broken_link/);
    },
  );
});

test("rejects @deprecated/compat tombstones in prose (doc::compat_tombstone)", () => {
  withFixture(
    {
      "docs/adr/example-decision.md": VALID_ADR,
      "ARCHITECTURE.md":
        "- [adr:example-decision](docs/adr/example-decision.md)\nOld API @deprecated keep for now.\n",
      "spec/README.md": "- [adr:example-decision](../docs/adr/example-decision.md)\n",
    },
    (root) => {
      const res = runCheck(root);
      assert.notEqual(res.status, 0);
      assert.match(res.stderr, /doc::compat_tombstone/);
    },
  );
});

test("rejects undefined semantic spec ID references (doc::spec_id)", () => {
  withFixture(
    {
      "docs/adr/example-decision.md": VALID_ADR,
      "ARCHITECTURE.md": "- [adr:example-decision](docs/adr/example-decision.md)\n",
      "spec/README.md":
        "- [adr:example-decision](../docs/adr/example-decision.md)\n| **`slice:demo`** | `PH1` | `repo` | Goal | `req:demo.missing_id` | `planned` |\n",
    },
    (root) => {
      const res = runCheck(root);
      assert.notEqual(res.status, 0);
      assert.match(res.stderr, /doc::spec_id/);
    },
  );
});
