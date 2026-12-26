#!/usr/bin/env node
/**
 * Fast, zero-dependency mechanical hygiene verification for `igouss/pi-roam-workspace`.
 *
 * Runs on every pre-commit, pre-push, `just check`, and CI run — including before
 * Slice S0 introduces `package.json` — so formatting, syntax, JSON, and hook/CI
 * parity mistakes are caught locally before commit.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

const EXCLUDED_DIRS = new Set([".git", "node_modules"]);
const TEXT_EXTENSIONS = new Set([
  ".css",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".nix",
  ".sh",
  ".toml",
  ".ts",
  ".tsx",
  ".txt",
  ".yaml",
  ".yml",
]);
const TEXT_BASENAMES = new Set([".gitignore", "justfile"]);

function isExcludedRelPath(relPath) {
  return (
    relPath.startsWith("test/fixtures/") ||
    relPath.startsWith("node_modules/") ||
    relPath.startsWith(".git/")
  );
}

function walkFiles(dir, rootDir) {
  const results = [];
  if (!existsSync(dir)) {
    return results;
  }
  for (const name of readdirSync(dir)) {
    if (EXCLUDED_DIRS.has(name)) {
      continue;
    }
    const fullPath = join(dir, name);
    const st = statSync(fullPath);
    if (st.isDirectory()) {
      results.push(...walkFiles(fullPath, rootDir));
    } else if (st.isFile()) {
      const rel = relative(rootDir, fullPath).split("\\").join("/");
      if (!isExcludedRelPath(rel)) {
        results.push(rel);
      }
    }
  }
  return results;
}

function listCandidateFiles(rootDir) {
  try {
    const tracked = execFileSync("git", ["ls-files", "-z"], {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard", "-z"], {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const staged = execFileSync(
      "git",
      ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"],
      {
        cwd: rootDir,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      },
    );
    const seen = new Set();
    for (const chunk of [tracked, untracked, staged]) {
      for (const entry of chunk.split("\0")) {
        if (entry.length === 0 || isExcludedRelPath(entry)) {
          continue;
        }
        if (existsSync(join(rootDir, entry))) {
          seen.add(entry);
        }
      }
    }
    return [...seen].sort();
  } catch {
    return walkFiles(rootDir, rootDir).sort();
  }
}

function isTextFile(relPath) {
  const base = relPath.split("/").pop() ?? relPath;
  if (TEXT_BASENAMES.has(base)) {
    return true;
  }
  return TEXT_EXTENSIONS.has(extname(base).toLowerCase());
}

function checkTextFormatting(rootDir, relPath, violations) {
  const fullPath = join(rootDir, relPath);
  const raw = readFileSync(fullPath);
  if (raw.length === 0) {
    return;
  }
  if (raw.includes(0)) {
    return;
  }
  const text = raw.toString("utf8");
  if (text.includes("\r\n")) {
    violations.push({
      file: relPath,
      reason: "contains CRLF line endings",
      fix: "Convert line endings to LF (\\n).",
    });
  }
  if (!text.endsWith("\n")) {
    violations.push({
      file: relPath,
      reason: "missing trailing newline at end of file",
      fix: "Add a final newline character at EOF.",
    });
  }
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.endsWith(" ") || line.endsWith("\t")) {
      violations.push({
        file: `${relPath}:${i + 1}`,
        reason: "has trailing whitespace",
        fix: "Remove trailing spaces/tabs.",
      });
      break;
    }
  }
}

function checkJsonFile(rootDir, relPath, violations) {
  try {
    JSON.parse(readFileSync(join(rootDir, relPath), "utf8"));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    violations.push({
      file: relPath,
      reason: `invalid JSON (${message})`,
      fix: "Fix JSON syntax errors.",
    });
  }
}

function checkYamlFile(rootDir, relPath, violations) {
  const text = readFileSync(join(rootDir, relPath), "utf8");
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    if (/^\t/.test(lines[i])) {
      violations.push({
        file: `${relPath}:${i + 1}`,
        reason: "uses tab indentation in YAML",
        fix: "Replace leading tabs with 2-space indentation.",
      });
      break;
    }
  }
}

function checkScriptSyntax(rootDir, relPath, violations) {
  const fullPath = join(rootDir, relPath);
  const ext = extname(relPath);
  if (ext === ".mjs" || ext === ".js") {
    try {
      execFileSync(process.execPath, ["--check", fullPath], {
        cwd: rootDir,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch {
      violations.push({
        file: relPath,
        reason: "failed `node --check` syntax validation",
        fix: `Run \`node --check ${relPath}\` and fix the JavaScript syntax error.`,
      });
    }
  } else if (ext === ".sh") {
    try {
      execFileSync("bash", ["-n", fullPath], {
        cwd: rootDir,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch {
      violations.push({
        file: relPath,
        reason: "failed `bash -n` shell syntax validation",
        fix: `Run \`bash -n ${relPath}\` and fix the shell syntax error.`,
      });
    }
  }
}

function checkRequiredFileTokens(rootDir, relPath, requiredTokens, violations) {
  const fullPath = join(rootDir, relPath);
  if (existsSync(fullPath)) {
    const text = readFileSync(fullPath, "utf8");
    for (const token of requiredTokens) {
      if (!text.includes(token)) {
        violations.push({
          file: relPath,
          reason: `missing required gate "${token}"`,
          fix: `Ensure ${relPath} enforces "${token}" for local/CI and framework.nix parity.`,
        });
      }
    }
    return;
  }
  violations.push({
    file: relPath,
    reason: `missing required file ${relPath}`,
    fix: `Restore ${relPath} with the required verification gates.`,
  });
}

function checkHookAndCiGates(rootDir, violations) {
  checkRequiredFileTokens(
    rootDir,
    "lefthook.yml",
    [
      "scripts/check-hygiene.mjs",
      "scripts/check-architecture.mjs",
      "--verify-fixtures",
      "npm run check",
      "npm test",
    ],
    violations,
  );
  checkRequiredFileTokens(
    rootDir,
    ".github/workflows/ci.yml",
    [
      "scripts/check-hygiene.mjs",
      "scripts/check-architecture.mjs",
      "--verify-fixtures",
      "npm run check",
      "test:server",
      "test:page",
    ],
    violations,
  );
}

function main() {
  const argv = process.argv.slice(2);
  const rootIdx = argv.indexOf("--root");
  const rootDir =
    rootIdx !== -1 && argv[rootIdx + 1] ? resolve(argv[rootIdx + 1]) : process.cwd();

  const files = listCandidateFiles(rootDir);
  const violations = [];

  for (const relPath of files) {
    if (isTextFile(relPath)) {
      checkTextFormatting(rootDir, relPath, violations);
    }
    const ext = extname(relPath).toLowerCase();
    if (ext === ".json") {
      checkJsonFile(rootDir, relPath, violations);
    } else if (ext === ".yml" || ext === ".yaml") {
      checkYamlFile(rootDir, relPath, violations);
    } else if (ext === ".mjs" || ext === ".js" || ext === ".sh") {
      checkScriptSyntax(rootDir, relPath, violations);
    }
  }

  checkHookAndCiGates(rootDir, violations);

  if (violations.length > 0) {
    for (const v of violations) {
      process.stderr.write(`[FAIL] HYGIENE (${v.file}): ${v.reason}\n  Fix: ${v.fix}\n`);
    }
    process.exit(1);
  }

  process.stdout.write(
    `[PASS] Repo hygiene passed (${files.length} file(s): syntax, JSON, YAML, whitespace, parity).\n`,
  );
}

main();
