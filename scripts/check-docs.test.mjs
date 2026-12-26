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

const VALID_ADR = `# D1: Example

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

test("rejects Superseded/Deprecated ADR tombstones (DOC-ADR-01)", () => {
  const superseded = VALID_ADR.replace("Accepted", "Superseded");
  withFixture(
    {
      "docs/adr/D1-old.md": superseded,
      "ARCHITECTURE.md": "- [D1](docs/adr/D1-old.md)\n",
      "spec/README.md": "- [D1](../docs/adr/D1-old.md)\n",
    },
    (root) => {
      const res = runCheck(root);
      assert.notEqual(res.status, 0);
      assert.match(res.stderr, /DOC-ADR-01/);
    },
  );
});

test("rejects broken relative Markdown links (DOC-LINK-01)", () => {
  withFixture(
    {
      "docs/adr/D1-ok.md": VALID_ADR,
      "ARCHITECTURE.md": "- [D1](docs/adr/D1-ok.md)\n- [Ghost](does-not-exist.md)\n",
      "spec/README.md": "- [D1](../docs/adr/D1-ok.md)\n",
    },
    (root) => {
      const res = runCheck(root);
      assert.notEqual(res.status, 0);
      assert.match(res.stderr, /DOC-LINK-01/);
    },
  );
});

test("rejects @deprecated/compat tombstones in prose (DOC-CLEAN-01)", () => {
  withFixture(
    {
      "docs/adr/D1-ok.md": VALID_ADR,
      "ARCHITECTURE.md": "- [D1](docs/adr/D1-ok.md)\nOld API @deprecated keep for now.\n",
      "spec/README.md": "- [D1](../docs/adr/D1-ok.md)\n",
    },
    (root) => {
      const res = runCheck(root);
      assert.notEqual(res.status, 0);
      assert.match(res.stderr, /DOC-CLEAN-01/);
    },
  );
});

test("rejects undefined spec ID references (DOC-SPEC-01)", () => {
  withFixture(
    {
      "docs/adr/D1-ok.md": VALID_ADR,
      "ARCHITECTURE.md": "- [D1](docs/adr/D1-ok.md)\n",
      "spec/README.md":
        "- [D1](../docs/adr/D1-ok.md)\n| **`S1`** | `PH1` | `repo` | Goal | `WSP-999` | check | `planned` |\n",
    },
    (root) => {
      const res = runCheck(root);
      assert.notEqual(res.status, 0);
      assert.match(res.stderr, /DOC-SPEC-01/);
    },
  );
});
