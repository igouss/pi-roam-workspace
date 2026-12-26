#!/usr/bin/env node
/**
 * Mechanical architecture checker for `igouss/pi-roam-workspace` (ADR D3).
 *
 * Enforces:
 * - F1.1 / F2.9: Every `.ts` file under `core/` stays pure, synchronous, and hostless
 *   (no `node:*`, `react`, `@earendil-works/*` runtime imports, `async`/`await`/`Promise`,
 *   or ambient host globals `process`, `fetch`, `window`, `document`, `Date`, `Math.random`, `console`).
 * - F7.6: Every ADR under `docs/adr/D*.md` contains a `## Trade-offs` section.
 * - F7.4: `--verify-fixtures` proves each rule catches its negative fixture under `test/fixtures/purity/`.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const RULES = [
  {
    id: "F1.1-node-import",
    description: "core/ must not import node:* modules (inject capabilities via ports)",
    pattern: /\bfrom\s+["']node:[^"']+["']|\bimport\s*\(\s*["']node:[^"']+["']\s*\)/,
    fix: "Move Node I/O to server.ts or an adapter and inject a narrow port interface into core/.",
  },
  {
    id: "F1.1-host-import",
    description: "core/ must not import react or @earendil-works/* runtime modules",
    pattern: /\bfrom\s+["'](react|react-dom|@earendil-works\/[^"']+)["']/,
    fix: "Keep core/ hostless; map core types to React/Chord/Elanor in web.tsx or server.ts.",
  },
  {
    id: "F2.9-async",
    description: "core/ must stay synchronous (no async functions, await, or Promise)",
    pattern: /\basync\s+(function\b|\()|\bawait\b|\bnew\s+Promise\b|\bPromise\s*</,
    fix: "Return pure Result/Outcome/Request values from core/ and execute effects in the shell.",
  },
  {
    id: "F1.1-ambient-global",
    description: "core/ must not read ambient globals (process, fetch, window, document, Date, Math.random, console)",
    pattern:
      /\b(process\.env|process\.cwd|process\.exit|fetch\s*\(|window\.|document\.|Date\.now\s*\(|new\s+Date\s*\(|Math\.random\s*\(|console\.)/,
    fix: "Pass time, randomness, config, and I/O explicitly in the command or Envelope argument.",
  },
];

function walkFiles(dir, ext) {
  let out = [];
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out = out.concat(walkFiles(full, ext));
    } else if (full.endsWith(ext)) {
      out.push(full);
    }
  }
  return out;
}

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
}

function checkFile(filePath, rootDir) {
  const raw = readFileSync(filePath, "utf8");
  const code = stripComments(raw);
  const violations = [];
  for (const rule of RULES) {
    if (rule.pattern.test(code)) {
      violations.push({
        rule: rule.id,
        file: relative(rootDir, filePath),
        fix: rule.fix,
      });
    }
  }
  return violations;
}

function checkAdrs(rootDir) {
  const adrFiles = walkFiles(join(rootDir, "docs", "adr"), ".md");
  const violations = [];
  for (const file of adrFiles) {
    const text = readFileSync(file, "utf8");
    if (!/^##\s+Trade-offs\b/m.test(text)) {
      violations.push({
        rule: "F7.6-adr-tradeoffs",
        file: relative(rootDir, file),
        fix: "Add a '## Trade-offs' section comparing the chosen design against rejected alternatives.",
      });
    }
  }
  return violations;
}

const rootDir = process.cwd();
const args = new Set(process.argv.slice(2));

if (args.has("--list")) {
  for (const rule of RULES) {
    process.stdout.write(`${rule.id}: ${rule.description}\n`);
  }
  process.stdout.write("F7.6-adr-tradeoffs: every docs/adr/*.md must include a ## Trade-offs section\n");
  process.exit(0);
}

if (args.has("--verify-fixtures")) {
  const fixtureDir = join(rootDir, "test", "fixtures", "purity");
  let failed = 0;
  for (const rule of RULES) {
    const fixtureFile = join(fixtureDir, `${rule.id}.ts`);
    let found = [];
    try {
      found = checkFile(fixtureFile, rootDir);
    } catch {
      process.stderr.write(`[FAIL] Missing negative fixture: ${relative(rootDir, fixtureFile)}\n`);
      failed += 1;
      continue;
    }
    if (!found.some((v) => v.rule === rule.id)) {
      process.stderr.write(
        `[FAIL] Negative fixture ${relative(rootDir, fixtureFile)} did not trigger rule ${rule.id}\n`,
      );
      failed += 1;
    }
  }
  if (failed > 0) {
    process.exit(1);
  }
  process.stdout.write(`[PASS] All ${RULES.length} negative purity fixtures triggered their expected rules.\n`);
  process.exit(0);
}

const coreFiles = walkFiles(join(rootDir, "core"), ".ts");
const violations = [
  ...coreFiles.flatMap((file) => checkFile(file, rootDir)),
  ...checkAdrs(rootDir),
];

if (violations.length > 0) {
  for (const v of violations) {
    process.stderr.write(`[FAIL] ${v.rule} (${v.file}): ${v.fix}\n`);
  }
  process.exit(1);
}

process.stdout.write(
  `[PASS] Core purity (${coreFiles.length} file(s)) and ADR trade-off checks passed.\n`,
);
