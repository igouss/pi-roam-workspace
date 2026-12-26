#!/usr/bin/env node
/**
 * Zero-dependency architecture & spec doc checks for `igouss/pi-roam-workspace`.
 * Enforces current-only semantic ADRs (`docs/adr/<slug>.md`, `Accepted` | `Proposed`),
 * ADR structure (`Date`, `Decision`, `Revisit When`, `Trade-offs` table, no `[verify ...]` in Accepted),
 * ADR index parity, semantic spec ID integrity (`req:*`, `inv:*`, `prop:*`, `slice:*`),
 * relative Markdown link validity, and no deprecation tombstones.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, posix, relative, resolve } from "node:path";

const ADR_STATUS_RE = /^-\s+\*\*Status:\*\*\s*(Accepted|Proposed)\b/m;
const ADR_DATE_RE = /^-\s+\*\*Date:\*\*\s*\d{4}-\d{2}-\d{2}\b/m;
const ADR_TABLE_SEP_RE = /^\|\s*:?-{3,}:?\s*\|/m;
const ADR_SLUG_FILE_RE = /^[a-z][a-z0-9-]*\.md$/;
const ADR_LINK_RE = /\((?:\.\.?\/)?(docs\/adr\/[a-z][a-z0-9-]*\.md)(?:#[^)]*)?\)/g;
const MD_LINK_RE = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const SPEC_ID_RE = /\b(?:req|inv|prop):[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*\b/g;
const VERIFY_RE = /\[verify\b/i;
const TOMBSTONE_RE = /@deprecated\b|TODO\(\s*compat\s*\)/i;

const EXCLUDED_DIRS = new Set([".git", "node_modules"]);

function walkMarkdownFiles(dir, rootDir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (EXCLUDED_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walkMarkdownFiles(full, rootDir, out);
    } else if (st.isFile() && name.endsWith(".md")) {
      out.push(relative(rootDir, full).split("\\").join("/"));
    }
  }
  return out.sort();
}

function stripFencedCodeBlocks(markdown) {
  let inFence = false;
  return markdown
    .split("\n")
    .filter((line) => {
      if (line.trimStart().startsWith("```")) {
        inFence = !inFence;
        return false;
      }
      return !inFence;
    })
    .join("\n");
}

function stripInlineCode(line) {
  let out = "";
  let inCode = false;
  for (let i = 0; i < line.length; i += 1) {
    if (line[i] === "`") {
      inCode = !inCode;
      continue;
    }
    if (!inCode) out += line[i];
  }
  return out;
}

function extractLevel2Sections(markdown) {
  const sections = new Map();
  let current = null;
  let body = [];
  for (const line of stripFencedCodeBlocks(markdown).split("\n")) {
    if (line.startsWith("## ")) {
      if (current !== null) sections.set(current, body.join("\n"));
      current = line.slice(3).trim();
      body = [];
    } else if (current !== null) {
      body.push(line);
    }
  }
  if (current !== null) sections.set(current, body.join("\n"));
  return sections;
}

function parseBulletToken(line, prefix) {
  if (!line.startsWith(prefix)) return null;
  const closeIdx = line.indexOf("`**", prefix.length);
  return closeIdx === -1 ? null : line.slice(prefix.length, closeIdx);
}

function extractSpecIds(text) {
  return [...text.matchAll(SPEC_ID_RE)].map((m) => m[0]);
}

function isExternalOrAnchor(target) {
  return (
    target.startsWith("#") ||
    target.startsWith("http://") ||
    target.startsWith("https://") ||
    target.startsWith("mailto:") ||
    target.startsWith("file://")
  );
}

function checkAdrs(rootDir, violations) {
  const adrDir = join(rootDir, "docs", "adr");
  const allMd = existsSync(adrDir)
    ? readdirSync(adrDir)
        .filter((f) => f.endsWith(".md"))
        .sort()
    : [];

  const validFiles = [];
  for (const name of allMd) {
    const rel = posix.join("docs/adr", name);
    if (!ADR_SLUG_FILE_RE.test(name)) {
      violations.push({
        rule: "doc::adr_metadata",
        file: rel,
        fix: "Rename ADR to a lowercase kebab-case semantic slug (`docs/adr/<slug>.md`, no numbered `D<N>-` prefix).",
      });
      continue;
    }
    validFiles.push(name);
    const prose = stripFencedCodeBlocks(readFileSync(join(adrDir, name), "utf8"));
    const statusMatch = prose.match(ADR_STATUS_RE);
    if (!statusMatch) {
      violations.push({
        rule: "doc::adr_metadata",
        file: rel,
        fix: "Set `- **Status:** Accepted` or `Proposed` (delete obsolete ADRs instead of marking them Superseded/Deprecated; git holds history).",
      });
    }
    if (!ADR_DATE_RE.test(prose)) {
      violations.push({
        rule: "doc::adr_metadata",
        file: rel,
        fix: "Add `- **Date:** YYYY-MM-DD` to the ADR metadata header.",
      });
    }
    const sections = extractLevel2Sections(prose);
    for (const req of ["Decision", "Revisit When", "Trade-offs"]) {
      if (!sections.has(req)) {
        violations.push({
          rule: "doc::adr_metadata",
          file: rel,
          fix: `Add a \`## ${req}\` section to the ADR.`,
        });
      }
    }
    const tradeoffs = sections.get("Trade-offs");
    if (tradeoffs !== undefined && !ADR_TABLE_SEP_RE.test(tradeoffs)) {
      violations.push({
        rule: "doc::adr_metadata",
        file: rel,
        fix: "Include a Markdown comparison table under `## Trade-offs`.",
      });
    }
    if (statusMatch?.[1] === "Accepted" && VERIFY_RE.test(prose)) {
      violations.push({
        rule: "doc::adr_metadata",
        file: rel,
        fix: "Keep ADR `Status: Proposed` until all `[verify ...]` items are resolved.",
      });
    }
  }

  const diskSet = new Set(validFiles.map((f) => posix.join("docs/adr", basename(f))));
  for (const docRel of ["ARCHITECTURE.md", "spec/README.md"]) {
    const fullPath = join(rootDir, docRel);
    if (!existsSync(fullPath)) continue;
    const text = stripFencedCodeBlocks(readFileSync(fullPath, "utf8"));
    const linked = new Set();
    for (const m of text.matchAll(ADR_LINK_RE)) {
      const target = m[1];
      linked.add(target);
      if (!existsSync(join(rootDir, target))) {
        violations.push({
          rule: "doc::adr_index",
          file: docRel,
          fix: `Remove or fix broken ADR link "${target}".`,
        });
      }
    }
    for (const adr of diskSet) {
      if (!linked.has(adr)) {
        violations.push({
          rule: "doc::adr_index",
          file: docRel,
          fix: `Index "${adr}" in ${docRel} (or delete it if obsolete).`,
        });
      }
    }
  }
  return validFiles.length;
}

function checkSpecIds(rootDir, violations) {
  const specPath = join(rootDir, "spec", "README.md");
  if (!existsSync(specPath)) return { defined: 0, referenced: 0 };
  const text = stripFencedCodeBlocks(readFileSync(specPath, "utf8"));
  const defined = new Set();
  const referenced = new Set();

  for (const line of text.split("\n")) {
    const top = parseBulletToken(line, "- **`");
    if (top && (top.startsWith("req:") || top.startsWith("inv:")) && extractSpecIds(top)[0] === top) {
      if (defined.has(top)) {
        violations.push({
          rule: "doc::spec_id",
          file: "spec/README.md",
          fix: `Remove duplicate spec ID "${top}".`,
        });
      }
      defined.add(top);
      continue;
    }
    const ind = parseBulletToken(line.trimStart(), "- **`");
    if (ind && ind.startsWith("prop:") && extractSpecIds(ind)[0] === ind) {
      if (defined.has(ind)) {
        violations.push({
          rule: "doc::spec_id",
          file: "spec/README.md",
          fix: `Remove duplicate property ID "${ind}".`,
        });
      }
      defined.add(ind);
      const idx = line.indexOf("covers ");
      if (idx !== -1) {
        const end = line.indexOf(")", idx);
        for (const id of extractSpecIds(end === -1 ? line.slice(idx) : line.slice(idx, end))) {
          referenced.add(id);
        }
      }
    }
    if (line.startsWith("|")) {
      const cols = line.split("|").map((c) => c.trim());
      const slice = cols[1] ?? "";
      if (slice.startsWith("**`slice:") && slice.endsWith("`**")) {
        for (const id of extractSpecIds(cols[5] ?? "")) referenced.add(id);
      }
    }
  }

  for (const id of referenced) {
    if (!defined.has(id)) {
      violations.push({
        rule: "doc::spec_id",
        file: "spec/README.md",
        fix: `Define "${id}" in spec/README.md or remove the stale reference.`,
      });
    }
  }
  return { defined: defined.size, referenced: referenced.size };
}

function checkMarkdownLinksAndTombstones(rootDir, violations) {
  const mdFiles = walkMarkdownFiles(rootDir, rootDir);
  for (const rel of mdFiles) {
    const full = join(rootDir, rel);
    const prose = stripFencedCodeBlocks(readFileSync(full, "utf8"));
    const lines = prose.split("\n");
    for (let i = 0; i < lines.length; i += 1) {
      const cleanLine = stripInlineCode(lines[i]);
      if (TOMBSTONE_RE.test(cleanLine)) {
        violations.push({
          rule: "doc::compat_tombstone",
          file: `${rel}:${i + 1}`,
          fix: "Refactor and delete obsolete references instead of leaving @deprecated/compat tombstones.",
        });
      }
      for (const m of cleanLine.matchAll(MD_LINK_RE)) {
        const rawTarget = m[1];
        if (isExternalOrAnchor(rawTarget)) continue;
        const hashIdx = rawTarget.indexOf("#");
        const pathPart = hashIdx === -1 ? rawTarget : rawTarget.slice(0, hashIdx);
        if (pathPart.length === 0) continue;
        const resolved = resolve(dirname(full), pathPart);
        if (!existsSync(resolved)) {
          violations.push({
            rule: "doc::broken_link",
            file: `${rel}:${i + 1}`,
            fix: `Update or delete broken relative link "${rawTarget}" so docs never point at removed files.`,
          });
        }
      }
    }
  }
  return mdFiles.length;
}

function main() {
  const argv = process.argv.slice(2);
  const rootIdx = argv.indexOf("--root");
  const rootDir =
    rootIdx !== -1 && argv[rootIdx + 1] ? resolve(argv[rootIdx + 1]) : process.cwd();
  const violations = [];
  const adrCount = checkAdrs(rootDir, violations);
  const spec = checkSpecIds(rootDir, violations);
  const mdCount = checkMarkdownLinksAndTombstones(rootDir, violations);

  if (violations.length > 0) {
    for (const v of violations) {
      process.stderr.write(`${v.rule} ${v.file}: ${v.fix}\n`);
    }
    process.exit(1);
  }
  process.stdout.write(
    `[PASS] Docs & ADRs passed (${adrCount} ADRs, ${spec.defined} spec IDs, ${mdCount} Markdown files verified).\n`,
  );
}

main();
