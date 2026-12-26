#!/usr/bin/env node
/**
 * Mechanical architecture fitness suite for `igouss/pi-roam-workspace` (`D10`: `FITNESS_RULES` below
 * is the single source of truth; run `--list` to inspect active rules and `--verify-fixtures` to
 * prove every rule catches its negative fixture).
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { builtinModules } from "node:module";
import { basename, join, posix, relative, resolve } from "node:path";

const NODE_BUILTINS = new Set(
  builtinModules.flatMap((m) => (m.startsWith("node:") ? [m, m.slice(5)] : [m, `node:${m}`])),
);

const BARE_ELANOR_PATTERN =
  /<(Field|Switch|Notice|SegmentedControl|Dialog|Popover|Menu|Tooltip|Tabs|Accordion|Collapsible|Select|Combobox|RadioGroup|CheckboxGroup)[\s/>]/;

const FORBIDDEN_PLUGIN_IMPORTS = [
  "rcarmo",
  "superdao",
  "kanbanestrator",
  "pi-kanban-orchestrator",
  "pi-roam-gondolin",
  "igouss.gondolin",
  "pi-roam-wayland-gui",
  "igouss.wayland-gui",
  "pi-roam-rexweb",
  "pi-roam-relay",
  "pi-roam-web-ide",
  "pi-roam-cicd",
];

const HOST_PACKAGES = new Set([
  "react",
  "react-dom",
  "@earendil-works/pi-roam",
  "@earendil-works/chord",
  "@earendil-works/elanor-react",
  "@earendil-works/elanor-markdown",
]);

export const FITNESS_RULES = [
  {
    id: "ARCH-CORE-01",
    scope: "core/**/*.ts",
    description: "Zero node:* or bare Node.js builtin imports in core/ (inject I/O via ports)",
  },
  {
    id: "ARCH-CORE-02",
    scope: "core/**/*.ts",
    description: "Zero react, react-dom, or @earendil-works/* imports (runtime or type) in core/",
  },
  {
    id: "ARCH-CORE-03",
    scope: "core/**/*.ts",
    description: "Core stays synchronous (no async, await, new Promise, or Promise<...>)",
  },
  {
    id: "ARCH-CORE-04",
    scope: "core/**/*.ts",
    description: "Zero ambient host globals in core/ (process, globalThis, fetch, window, document, Date, Math.random, console, timers)",
  },
  {
    id: "ARCH-CORE-05",
    scope: "core/**/*.ts",
    description: "Zero type-escape hatches in core/ (@ts-ignore, @ts-nocheck, @ts-expect-error, explicit any)",
  },
  {
    id: "ARCH-CORE-06",
    scope: "core/**/*.ts",
    description: "Zero module-level mutable state in core/ (no top-level let/var or mutable new Map/Set)",
  },
  {
    id: "ARCH-BOUNDARY-01",
    scope: "*.ts, *.tsx, core/**/*.ts",
    description: "Unidirectional isolation: never import sibling/community plugins or paths escaping repo root",
  },
  {
    id: "ARCH-BOUNDARY-02",
    scope: "contract*.ts(x)",
    description: "Pi Roam contract hygiene: never createContext (use namedContext), never import own*/server*, never re-export ./contract.ts from facet contracts",
  },
  {
    id: "ARCH-BOUNDARY-03",
    scope: "*.tsx, test/*.tsx",
    description: "Zero bare Elanor compound namespace tags (always use <Component.Root>)",
  },
  {
    id: "ARCH-BOUNDARY-04",
    scope: "plugin.json, package.json, tsconfig.json",
    description: "Pi Roam manifest, zero-dep shell, public contract exports, and tsconfig core/ inclusion invariants",
  },
  {
    id: "ARCH-STATE-01",
    scope: "*.ts, *.tsx, core/**/*.ts",
    description: "Persisted UI state uses versioned Pi Roam pageSlot/Things/Store (no raw browser storage; stored pageSlots declare integer version and schema/parse)",
  },
  {
    id: "ARCH-TEST-01",
    scope: "test/*.test.ts(x)",
    description: "Every test file declares covers: referencing valid spec IDs defined in spec/README.md",
  },
  {
    id: "ARCH-DOC-01",
    scope: "docs/adr/D*.md",
    description: "Every ADR has Status, Date, Decision, Revisit When triggers (D9), and Trade-offs table; Accepted ADRs contain zero unresolved [verify ...] markers",
  },
  {
    id: "ARCH-DOC-02",
    scope: "spec/README.md, ARCHITECTURE.md, docs/adr/",
    description: "Spec requirement/invariant/property IDs and ADR cross-references are unique and complete",
  },
];

function walkFiles(dir, predicate, excludeDirs = new Set(["node_modules", ".git"])) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (excludeDirs.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walkFiles(full, predicate, excludeDirs));
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

function listRootFiles(dir, predicate) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isFile() && predicate(name)) {
      out.push(full);
    }
  }
  return out;
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

const REGEX_PREV_KEYWORDS = new Set([
  "return",
  "throw",
  "case",
  "in",
  "of",
  "typeof",
  "void",
  "delete",
  "await",
  "yield",
  "new",
]);

function isRegexContext(out) {
  let j = out.length - 1;
  while (j >= 0 && /\s/.test(out[j])) {
    j -= 1;
  }
  if (j < 0) return true;
  const prev = out[j];
  if ("=([{,;:.!?&|~^+-*%<>\n".includes(prev)) return true;
  if (/[A-Za-z0-9_$]/.test(prev)) {
    let start = j;
    while (start > 0 && /[A-Za-z0-9_$]/.test(out[start - 1])) {
      start -= 1;
    }
    return REGEX_PREV_KEYWORDS.has(out.slice(start, j + 1));
  }
  return false;
}

function stripStringsAndComments(source) {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") {
        i += 1;
      }
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
        if (source[i] === "\n") out += "\n";
        i += 1;
      }
      i += 2;
      continue;
    }
    if (ch === "/" && isRegexContext(out)) {
      out += " ";
      i += 1;
      let inClass = false;
      while (i < source.length && source[i] !== "\n") {
        if (source[i] === "\\") {
          i += 2;
          continue;
        }
        if (source[i] === "[") {
          inClass = true;
        } else if (source[i] === "]") {
          inClass = false;
        } else if (source[i] === "/" && !inClass) {
          i += 1;
          while (i < source.length && /[a-z]/i.test(source[i])) {
            i += 1;
          }
          break;
        }
        i += 1;
      }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      out += " ";
      i += 1;
      while (i < source.length) {
        if (source[i] === "\\") {
          i += 2;
          continue;
        }
        if (source[i] === quote) {
          i += 1;
          break;
        }
        if (source[i] === "\n") {
          out += "\n";
          if (quote !== "`") {
            i += 1;
            break;
          }
        }
        i += 1;
      }
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function extractTopLevelCode(cleaned) {
  let out = "";
  let braceDepth = 0;
  let parenDepth = 0;
  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (ch === "{") {
      braceDepth += 1;
      out += " ";
    } else if (ch === "}") {
      braceDepth = Math.max(0, braceDepth - 1);
      out += " ";
    } else if (ch === "(") {
      parenDepth += 1;
      out += " ";
    } else if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
      out += " ";
    } else if (braceDepth === 0 && parenDepth === 0) {
      out += ch;
    } else if (ch === "\n") {
      out += "\n";
    } else {
      out += " ";
    }
  }
  return out;
}

function extractBalancedBlock(text, openIndex, openChar, closeChar) {
  if (text[openIndex] !== openChar) return null;
  let depth = 0;
  for (let i = openIndex; i < text.length; i += 1) {
    if (text[i] === openChar) depth += 1;
    else if (text[i] === closeChar) {
      depth -= 1;
      if (depth === 0) {
        return text.slice(openIndex + 1, i);
      }
    }
  }
  return null;
}

function extractModuleSpecifiers(code) {
  const specs = [];
  const patterns = [
    /\b(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const re of patterns) {
    for (const match of code.matchAll(re)) {
      specs.push(match[1]);
    }
  }
  return specs;
}

function parseSpecDefinitions(rootDir) {
  const specPath = join(rootDir, "spec", "README.md");
  if (!existsSync(specPath)) return null;
  const text = readFileSync(specPath, "utf8");
  const defined = new Set();
  const duplicates = [];

  const register = (id) => {
    if (defined.has(id)) duplicates.push(id);
    defined.add(id);
  };

  for (const match of text.matchAll(/^-\s+\*\*`(WSP-\d{3}|INV-[A-Z0-9-]+)`\*\*/gm)) {
    register(match[1]);
  }
  for (const match of text.matchAll(/^\s*-\s+\*\*`(P\d+)`\*\*/gm)) {
    register(match[1]);
  }

  return { text, defined, duplicates, rel: "spec/README.md" };
}

function checkCoreFiles(rootDir, violations) {
  const coreFiles = walkFiles(join(rootDir, "core"), (p) => p.endsWith(".ts"));
  for (const filePath of coreFiles) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const raw = readFileSync(filePath, "utf8");
    const code = stripComments(raw);
    const cleaned = stripStringsAndComments(raw);
    const topLevel = extractTopLevelCode(cleaned);
    const specs = extractModuleSpecifiers(code);

    for (const spec of specs) {
      if (NODE_BUILTINS.has(spec)) {
        violations.push({
          rule: "ARCH-CORE-01",
          file: rel,
          reason: `core/ imports Node builtin "${spec}"`,
          fix: "Move Node I/O to server.ts or an adapter and inject a narrow port interface into core/.",
        });
        break;
      }
    }

    for (const spec of specs) {
      if (
        spec === "react" ||
        spec === "react-dom" ||
        spec.startsWith("react/") ||
        spec.startsWith("react-dom/") ||
        spec.startsWith("@earendil-works/")
      ) {
        violations.push({
          rule: "ARCH-CORE-02",
          file: rel,
          reason: `core/ imports host package "${spec}"`,
          fix: "Keep core/ 100% hostless (no react or @earendil-works/* runtime or type imports); map types in shell facets.",
        });
        break;
      }
    }

    if (/\basync\s+(?:function\b|[A-Za-z_$][\w$]*\s*\(|\()|\bawait\b|\bnew\s+Promise\b|\bPromise\s*</.test(code)) {
      violations.push({
        rule: "ARCH-CORE-03",
        file: rel,
        reason: "core/ uses async/await or Promise",
        fix: "Return pure synchronous Result/Outcome values from core/ and run async effects in the shell.",
      });
    }

    if (
      /\b(process\.|globalThis\.|fetch\s*\(|window\.|document\.|Date\.now\s*\(|new\s+Date\s*\(|Math\.random\s*\(|console\.|setTimeout\s*\(|setInterval\s*\(|performance\.now\s*\()/.test(
        code,
      )
    ) {
      violations.push({
        rule: "ARCH-CORE-04",
        file: rel,
        reason: "core/ accesses ambient host globals",
        fix: "Pass clock timestamps, IDs, config, and I/O ports explicitly in command or query arguments.",
      });
    }

    if (
      /@ts-(?:ignore|nocheck|expect-error)\b/.test(raw) ||
      /(?::\s*any\b|\bas\s+any\b|<\s*any\s*>)/.test(code)
    ) {
      violations.push({
        rule: "ARCH-CORE-05",
        file: rel,
        reason: "core/ contains @ts-* suppression or explicit any",
        fix: "Model the invariant with strict discriminated unions or unknown + narrowing instead of type escapes.",
      });
    }

    if (/(?:^|[;\n])\s*(?:export\s+)?(?:let|var)\s+[A-Za-z_$]/.test(topLevel)) {
      violations.push({
        rule: "ARCH-CORE-06",
        file: rel,
        reason: "core/ declares module-level mutable variable (let/var)",
        fix: "Keep core/ stateless across calls; pass state explicitly as function arguments instead of module-level variables.",
      });
    } else {
      const mutableCollectionRe =
        /(?:^|[;\n])\s*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)([^=\n]*)=\s*new\s+(Map|Set)\b/g;
      for (const match of topLevel.matchAll(mutableCollectionRe)) {
        const [, name, annotation, kind] = match;
        const requiredType = kind === "Map" ? "ReadonlyMap" : "ReadonlySet";
        if (!annotation.includes(requiredType)) {
          violations.push({
            rule: "ARCH-CORE-06",
            file: rel,
            reason: `core/ declares module-level mutable ${kind} "${name}" without ${requiredType} annotation`,
            fix: `Annotate read-only lookup collections as ${requiredType}<...> or create mutable collections inside pure functions.`,
          });
          break;
        }
      }
    }
  }
  return coreFiles.length;
}

function checkBoundaries(rootDir, violations) {
  const rootCodeFiles = listRootFiles(rootDir, (n) => n.endsWith(".ts") || n.endsWith(".tsx"));
  const coreFiles = walkFiles(join(rootDir, "core"), (p) => p.endsWith(".ts"));
  const allPluginCode = [...rootCodeFiles, ...coreFiles];

  for (const filePath of allPluginCode) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const code = stripComments(readFileSync(filePath, "utf8"));
    const specs = extractModuleSpecifiers(code);

    for (const spec of specs) {
      const lower = spec.toLowerCase();
      const forbiddenHit = FORBIDDEN_PLUGIN_IMPORTS.find((bad) => lower.includes(bad));
      if (forbiddenHit) {
        violations.push({
          rule: "ARCH-BOUNDARY-01",
          file: rel,
          reason: `imports forbidden sibling or community plugin specifier "${spec}"`,
          fix: "Communicate exclusively through Pi Roam contracts (<HostedView>, SessionFrame, FileViewers) or public workspace tokens.",
        });
        break;
      }
      if (spec.startsWith(".")) {
        const resolved = resolve(join(filePath, ".."), spec);
        const relResolved = relative(rootDir, resolved);
        if (relResolved.startsWith("..")) {
          violations.push({
            rule: "ARCH-BOUNDARY-01",
            file: rel,
            reason: `relative import "${spec}" escapes repository root`,
            fix: "Keep all relative imports strictly within this plugin repository.",
          });
          break;
        }
      }
    }
  }

  // ARCH-BOUNDARY-02: Pi Roam public contract hygiene
  const contractFiles = rootCodeFiles.filter((p) => /^contract(\.[a-z]+)?\.tsx?$/.test(basename(p)));
  for (const filePath of contractFiles) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const name = basename(filePath);
    const code = stripComments(readFileSync(filePath, "utf8"));
    const specs = extractModuleSpecifiers(code);

    if (/\bcreateContext\s*(?:<|\()/.test(code)) {
      violations.push({
        rule: "ARCH-BOUNDARY-02",
        file: rel,
        reason: "public contract calls React createContext()",
        fix: "Use Pi Roam's namedContext(name, fallback) from @earendil-works/pi-roam/v1/web so bundled copies share identity.",
      });
    }

    const leaksPrivate = specs.find((s) => /^\.\/(?:own(?:\.[a-z]+)?|server)(?:\.tsx?)?$/.test(s));
    if (leaksPrivate) {
      violations.push({
        rule: "ARCH-BOUNDARY-02",
        file: rel,
        reason: `public contract imports private/server module "${leaksPrivate}"`,
        fix: "Keep contract*.ts strictly to shared schemas, tokens, and registries; never import own* or server modules.",
      });
    }

    if (name !== "contract.ts" && name !== "contract.tsx") {
      if (/\bexport\s+(?:\*|\{[^}]*\})\s+from\s+["']\.\/contract(?:\.ts)?["']/.test(code)) {
        violations.push({
          rule: "ARCH-BOUNDARY-02",
          file: rel,
          reason: `facet contract ${name} re-exports ./contract.ts`,
          fix: "Import from ./contract.ts internally if needed, but never re-export it from facet contracts (Pi Roam boundary rule).",
        });
      }
    }
  }

  // ARCH-BOUNDARY-03: Bare Elanor compound tags in *.tsx and test/*.tsx (excluding test/fixtures)
  const tsxFiles = [
    ...rootCodeFiles.filter((p) => p.endsWith(".tsx")),
    ...walkFiles(join(rootDir, "test"), (p) => p.endsWith(".tsx"), new Set(["fixtures", "node_modules"])),
  ];
  for (const filePath of tsxFiles) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const code = stripComments(readFileSync(filePath, "utf8"));
    const match = code.match(BARE_ELANOR_PATTERN);
    if (match) {
      violations.push({
        rule: "ARCH-BOUNDARY-03",
        file: rel,
        reason: `renders bare Elanor compound tag <${match[1]}>`,
        fix: `Use the compound root form <${match[1]}.Root> to prevent React runtime error #130.`,
      });
    }
  }

  // ARCH-BOUNDARY-04: Manifest, zero-dep shell, exports, and tsconfig checks (when present)
  const manifestPath = join(rootDir, "plugin.json");
  const pkgPath = join(rootDir, "package.json");
  const tsconfigPath = join(rootDir, "tsconfig.json");
  const hasCoreTs = coreFiles.length > 0;

  let manifest = null;
  if (existsSync(manifestPath)) {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const pluginName = manifest.name ?? "";
    if (!/^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)+$/.test(pluginName)) {
      violations.push({
        rule: "ARCH-BOUNDARY-04",
        file: "plugin.json",
        reason: `invalid Pi Roam plugin name "${pluginName}"`,
        fix: "Use dot-separated kebab-case plugin IDs such as igouss.workspace.",
      });
    }
  }

  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
    const deps = pkg.dependencies ?? {};
    const depNames = Object.keys(deps);
    if (depNames.length > 0) {
      const hostHit = depNames.find((d) => HOST_PACKAGES.has(d) || d.startsWith("@earendil-works/elanor-"));
      violations.push({
        rule: "ARCH-BOUNDARY-04",
        file: "package.json",
        reason: hostHit
          ? `lists host package "${hostHit}" in runtime dependencies`
          : `lists runtime dependencies (${depNames.join(", ")}) in zero-dep shell`,
        fix: "Keep igouss.workspace zero-dep (D2/D6); declare @earendil-works/pi-roam only in peerDependencies/devDependencies.",
      });
    }
    if (manifest && (pkg.description ?? "") !== (manifest.description ?? "")) {
      violations.push({
        rule: "ARCH-BOUNDARY-04",
        file: "package.json",
        reason: "package.json description does not match plugin.json description",
        fix: "Keep package.json description identical to plugin.json description (framework.nix invariant).",
      });
    }
    if (!Array.isArray(pkg.keywords) || !pkg.keywords.includes("pi-roam-plugin")) {
      violations.push({
        rule: "ARCH-BOUNDARY-04",
        file: "package.json",
        reason: 'package.json keywords missing "pi-roam-plugin"',
        fix: 'Add "pi-roam-plugin" to package.json keywords.',
      });
    }
    const exportsField = pkg.exports ?? {};
    for (const key of Object.keys(exportsField)) {
      if (key.includes("own") || String(exportsField[key]).includes("own")) {
        violations.push({
          rule: "ARCH-BOUNDARY-04",
          file: "package.json",
          reason: `package.json exports exposes private module "${key}"`,
          fix: "Publish only ./contract and ./contract.web in package.json exports (never own*.ts).",
        });
      }
    }
  }

  if (existsSync(tsconfigPath)) {
    const tsconfig = JSON.parse(readFileSync(tsconfigPath, "utf8"));
    if (tsconfig.extends !== "@earendil-works/pi-roam/tsconfig.plugin.json") {
      violations.push({
        rule: "ARCH-BOUNDARY-04",
        file: "tsconfig.json",
        reason: 'tsconfig.json must extend "@earendil-works/pi-roam/tsconfig.plugin.json"',
        fix: 'Set "extends": "@earendil-works/pi-roam/tsconfig.plugin.json" in tsconfig.json.',
      });
    }
    const inc = Array.isArray(tsconfig.include) ? tsconfig.include : [];
    const hasCoreInc = inc.some((p) => p === "core/*.ts" || p === "core/**/*.ts");
    if (!inc.includes("*.ts") || !inc.includes("*.tsx") || (hasCoreTs && !hasCoreInc)) {
      violations.push({
        rule: "ARCH-BOUNDARY-04",
        file: "tsconfig.json",
        reason: `tsconfig.json include [${inc.join(", ")}] misses required patterns (*.ts, *.tsx${hasCoreTs ? ", core/*.ts" : ""})`,
        fix: 'Set tsconfig.json "include" to cover "*.ts", "*.tsx", and "core/*.ts".',
      });
    }
  }
}

function checkTestTraceability(rootDir, specInfo, violations) {
  const testDir = join(rootDir, "test");
  const testFiles = walkFiles(
    testDir,
    (p) => p.endsWith(".test.ts") || p.endsWith(".test.tsx"),
    new Set(["fixtures", "node_modules"]),
  );

  for (const filePath of testFiles) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const text = readFileSync(filePath, "utf8");
    const coversMatches = [...text.matchAll(/\bcovers:\s*([^\n*]+)/g)];
    if (coversMatches.length === 0) {
      violations.push({
        rule: "ARCH-TEST-01",
        file: rel,
        reason: "test file has no covers: traceability annotation",
        fix: "Add a /** covers: WSP-NNN, INV-..., P... */ annotation referencing real spec/README.md IDs.",
      });
      continue;
    }

    const ids = coversMatches.flatMap((m) =>
      [...m[1].matchAll(/\b(WSP-\d{3}|INV-[A-Z0-9-]+|P\d+)\b/g)].map((x) => x[1]),
    );
    if (ids.length === 0) {
      violations.push({
        rule: "ARCH-TEST-01",
        file: rel,
        reason: "covers: annotation contains no recognizable WSP-NNN, INV-*, or P<N> IDs",
        fix: "Reference concrete spec IDs such as WSP-001, INV-WSP-1, or P1 in covers:.",
      });
      continue;
    }

    if (specInfo) {
      const unknown = ids.filter((id) => !specInfo.defined.has(id));
      if (unknown.length > 0) {
        violations.push({
          rule: "ARCH-TEST-01",
          file: rel,
          reason: `covers: references unknown spec ID(s): ${[...new Set(unknown)].join(", ")}`,
          fix: "Update covers: to match IDs defined in spec/README.md, or add the missing requirement to spec/README.md.",
        });
      }
    }
  }
}

function checkDocsAndAdrs(rootDir, specInfo, violations) {
  const adrDir = join(rootDir, "docs", "adr");
  const adrFiles = walkFiles(adrDir, (p) => /^D\d+.*\.md$/.test(basename(p)));

  for (const filePath of adrFiles) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const text = readFileSync(filePath, "utf8");

    const statusMatch = text.match(/^-\s+\*\*Status:\*\*\s*(Accepted|Proposed|Deprecated|Superseded)\b/m);
    if (!statusMatch) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR missing valid `- **Status:** Accepted | Proposed | Deprecated | Superseded` header",
        fix: "Add a `- **Status:** Accepted` or `- **Status:** Proposed` metadata line at the top of the ADR.",
      });
    }

    if (!/^-\s+\*\*Date:\*\*\s*\d{4}-\d{2}-\d{2}\b/m.test(text)) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR missing `- **Date:** YYYY-MM-DD` metadata line",
        fix: "Add an ISO date line `- **Date:** YYYY-MM-DD` to the ADR header.",
      });
    }

    if (!/^##\s+Decision\b/m.test(text)) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR missing `## Decision` section",
        fix: "Add a clear `## Decision` section stating the architectural choice.",
      });
    }

    if (!/^##\s+Revisit When\b/m.test(text)) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR missing `## Revisit When` falsification triggers (D9)",
        fix: "Add a `## Revisit When` section naming concrete conditions that falsify this ADR so future agents fix it instead of working around it.",
      });
    }

    const tradeoffsIdx = text.search(/^##\s+Trade-offs\b/m);
    if (tradeoffsIdx === -1) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR missing `## Trade-offs` section",
        fix: "Add a `## Trade-offs` section with a Markdown comparison table against rejected alternatives.",
      });
    } else {
      const section = text.slice(tradeoffsIdx);
      if (!/^\|\s*:?-{3,}:?\s*\|/m.test(section)) {
        violations.push({
          rule: "ARCH-DOC-01",
          file: rel,
          reason: "ADR `## Trade-offs` section has no Markdown comparison table",
          fix: "Include a Markdown table comparing the chosen approach against rejected alternatives in `## Trade-offs`.",
        });
      }
    }

    if (statusMatch && statusMatch[1] === "Accepted" && /\[verify\b/i.test(text)) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "Accepted ADR contains unresolved `[verify ...]` marker",
        fix: "Downgrade ADR Status to `Proposed` until verification completes, or resolve and remove the `[verify ...]` marker.",
      });
    }
  }

  // ARCH-DOC-02: Spec ID uniqueness & cross-reference integrity
  if (specInfo) {
    for (const dup of specInfo.duplicates) {
      violations.push({
        rule: "ARCH-DOC-02",
        file: specInfo.rel,
        reason: `duplicate spec ID definition "${dup}"`,
        fix: `Give each requirement, invariant, and property a unique ID in ${specInfo.rel}.`,
      });
    }

    // Check Covers references in properties (`covers ...`) and vertical slice rows (`| **`S1`** | ...`)
    const referenced = new Set();
    for (const line of specInfo.text.split("\n")) {
      if (/^\s*-\s+\*\*`P\d+`\*\*/.test(line)) {
        const coversPart = line.match(/covers\s+([^)]+)\)/);
        if (coversPart) {
          for (const id of coversPart[1].matchAll(/\b(WSP-\d{3}|INV-[A-Z0-9-]+|P\d+)\b/g)) {
            referenced.add(id[1]);
          }
        }
      }
      if (/^\|\s*\*\*`S\d+`\*\*\s*\|/.test(line)) {
        const cols = line.split("|").map((c) => c.trim());
        // Columns: ["", Slice, Phase, Repo, Goal, Covers, Verification, Status, ""]
        const coversCol = cols[5] ?? "";
        for (const id of coversCol.matchAll(/\b(WSP-\d{3}|INV-[A-Z0-9-]+|P\d+)\b/g)) {
          referenced.add(id[1]);
        }
      }
    }

    for (const refId of referenced) {
      if (!specInfo.defined.has(refId)) {
        violations.push({
          rule: "ARCH-DOC-02",
          file: specInfo.rel,
          reason: `spec references undefined ID "${refId}" in Properties or Vertical Slices`,
          fix: `Define "${refId}" in spec/README.md or fix the typo in the Covers reference.`,
        });
      }
    }
  }

  // Check ADR links in ARCHITECTURE.md and spec/README.md
  const adrDiskSet = new Set(adrFiles.map((f) => posix.join("docs/adr", basename(f))));
  for (const docRel of ["ARCHITECTURE.md", "spec/README.md"]) {
    const docPath = join(rootDir, docRel);
    if (!existsSync(docPath)) continue;
    const text = readFileSync(docPath, "utf8");
    const linkedAdrs = new Set();

    for (const match of text.matchAll(/\((?:\.\.\/)?(docs\/adr\/D\d+[^)]*\.md)\)/g)) {
      const target = match[1];
      linkedAdrs.add(target);
      if (!existsSync(join(rootDir, target))) {
        violations.push({
          rule: "ARCH-DOC-02",
          file: docRel,
          reason: `broken ADR link "${target}"`,
          fix: `Create ${target} or fix the ADR link in ${docRel}.`,
        });
      }
    }

    for (const diskAdr of adrDiskSet) {
      if (!linkedAdrs.has(diskAdr)) {
        violations.push({
          rule: "ARCH-DOC-02",
          file: docRel,
          reason: `ADR "${diskAdr}" exists on disk but is not indexed in ${docRel}`,
          fix: `Add an index link to ${diskAdr} in ${docRel} so documentation stays synchronized.`,
        });
      }
    }
  }
}

function checkStateDiscipline(rootDir, violations) {
  const rootCodeFiles = listRootFiles(rootDir, (n) => n.endsWith(".ts") || n.endsWith(".tsx"));
  const coreFiles = walkFiles(join(rootDir, "core"), (p) => p.endsWith(".ts"));
  const allPluginCode = [...rootCodeFiles, ...coreFiles];

  for (const filePath of allPluginCode) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const raw = readFileSync(filePath, "utf8");
    const cleaned = stripStringsAndComments(raw);

    const rawStorageMatch = cleaned.match(/\b(localStorage|sessionStorage|indexedDB)\b/);
    if (rawStorageMatch) {
      violations.push({
        rule: "ARCH-STATE-01",
        file: rel,
        reason: `uses raw browser storage ("${rawStorageMatch[1]}") instead of Pi Roam pageSlot/Store`,
        fix: "Persist UI state via plugin.pageSlot(..., { stored: { version: 1, parse | schema } }) or Pi Roam Things/Store (D4).",
      });
    }

    const pageSlotRe = /\.pageSlot(?:\s*<[^>]*>)?\s*\(/g;
    for (const match of cleaned.matchAll(pageSlotRe)) {
      const openParen = match.index + match[0].length - 1;
      const argsBody = extractBalancedBlock(cleaned, openParen, "(", ")");
      if (argsBody === null) continue;

      const storedMatch = argsBody.match(/\bstored\s*:\s*\{/);
      if (!storedMatch || storedMatch.index === undefined) continue;

      const openBrace = storedMatch.index + storedMatch[0].length - 1;
      const storedBody = extractBalancedBlock(argsBody, openBrace, "{", "}");
      if (storedBody === null) continue;

      const hasVersion = /\bversion\s*:\s*[1-9]\d*\b/.test(storedBody);
      const hasValidator = /\b(?:schema|parse)\s*:/.test(storedBody);
      if (!hasVersion || !hasValidator) {
        const missing = [
          !hasVersion ? "positive integer `version`" : null,
          !hasValidator ? "`schema` or `parse` validator" : null,
        ]
          .filter(Boolean)
          .join(" and ");
        violations.push({
          rule: "ARCH-STATE-01",
          file: rel,
          reason: `stored pageSlot is missing ${missing}`,
          fix: "Declare `stored: { version: 1, schema: ... }` or `stored: { version: 1, parse: ... }` on every persisted pageSlot.",
        });
      }
    }
  }
}

export function runArchitectureChecks(rootDir) {
  const violations = [];
  const coreFileCount = checkCoreFiles(rootDir, violations);
  checkBoundaries(rootDir, violations);
  checkStateDiscipline(rootDir, violations);
  const specInfo = parseSpecDefinitions(rootDir);
  checkTestTraceability(rootDir, specInfo, violations);
  checkDocsAndAdrs(rootDir, specInfo, violations);
  return { violations, coreFileCount };
}

function verifyFixtures(rootDir) {
  const fixtureRoot = join(rootDir, "test", "fixtures", "architecture");
  let failed = 0;

  // Positive control fixture must produce 0 violations
  const passDir = join(fixtureRoot, "PASS-baseline");
  if (!existsSync(passDir)) {
    process.stderr.write("[FAIL] Missing positive baseline fixture: test/fixtures/architecture/PASS-baseline\n");
    failed += 1;
  } else {
    const { violations } = runArchitectureChecks(passDir);
    if (violations.length > 0) {
      process.stderr.write("[FAIL] Positive baseline fixture PASS-baseline unexpectedly failed:\n");
      for (const v of violations) {
        process.stderr.write(`  - ${v.rule} (${v.file}): ${v.reason}\n`);
      }
      failed += 1;
    }
  }

  // Every fitness rule must have a matching negative fixture directory triggering that exact rule
  for (const rule of FITNESS_RULES) {
    const dir = join(fixtureRoot, rule.id);
    if (!existsSync(dir)) {
      process.stderr.write(`[FAIL] Missing negative fixture directory: test/fixtures/architecture/${rule.id}\n`);
      failed += 1;
      continue;
    }
    const { violations } = runArchitectureChecks(dir);
    if (!violations.some((v) => v.rule === rule.id)) {
      process.stderr.write(
        `[FAIL] Negative fixture test/fixtures/architecture/${rule.id} did not trigger ${rule.id}\n`,
      );
      failed += 1;
    }
  }

  if (failed > 0) {
    process.exit(1);
  }
  process.stdout.write(
    `[PASS] Verified positive baseline + all ${FITNESS_RULES.length} negative architecture fitness fixtures.\n`,
  );
  process.exit(0);
}

// CLI entry point
const argv = process.argv.slice(2);
if (argv.includes("--list")) {
  for (const rule of FITNESS_RULES) {
    process.stdout.write(`${rule.id} [${rule.scope}]: ${rule.description}\n`);
  }
  process.exit(0);
}

const rootIdx = argv.indexOf("--root");
const targetRoot = rootIdx !== -1 && argv[rootIdx + 1] ? resolve(argv[rootIdx + 1]) : process.cwd();

if (argv.includes("--verify-fixtures")) {
  verifyFixtures(targetRoot);
}

const { violations, coreFileCount } = runArchitectureChecks(targetRoot);
if (violations.length > 0) {
  for (const v of violations) {
    process.stderr.write(`[FAIL] ${v.rule} (${v.file}): ${v.reason}\n  Fix: ${v.fix}\n`);
  }
  process.exit(1);
}

process.stdout.write(
  `[PASS] Architecture fitness suite passed (${FITNESS_RULES.length} rules checked; ${coreFileCount} core/ file(s)).\n`,
);
