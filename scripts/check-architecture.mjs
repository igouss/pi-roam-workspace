#!/usr/bin/env node
/**
 * Mechanical architecture fitness suite for `igouss/pi-roam-workspace` (`D10`: `FITNESS_RULES` below
 * is the single source of truth; run `--list` to inspect active rules and `--verify-fixtures` to
 * prove every rule catches its negative fixture). Uses TypeScript's AST (`D11`) for TS/TSX checks.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { builtinModules } from "node:module";
import { basename, join, posix, relative, resolve } from "node:path";
import { NodeFlags, SyntaxKind } from "typescript/ast";
import * as is from "typescript/ast/is";
import { getLeadingCommentRanges, getTrailingCommentRanges } from "typescript/ast/scanner";
import { API } from "typescript/sync";

const NODE_BUILTINS = new Set(
  builtinModules.flatMap((m) => (m.startsWith("node:") ? [m, m.slice(5)] : [m, `node:${m}`])),
);

const BARE_ELANOR_NAMES = new Set([
  "Field",
  "Switch",
  "Notice",
  "SegmentedControl",
  "Dialog",
  "Popover",
  "Menu",
  "Tooltip",
  "Tabs",
  "Accordion",
  "Collapsible",
  "Select",
  "Combobox",
  "RadioGroup",
  "CheckboxGroup",
]);

const AMBIENT_HOST_GLOBALS = new Set([
  "process",
  "globalThis",
  "fetch",
  "window",
  "document",
  "Date",
  "console",
  "setTimeout",
  "setInterval",
  "queueMicrotask",
  "performance",
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "navigator",
  "crypto",
]);

const RAW_BROWSER_STORAGE = new Set(["localStorage", "sessionStorage", "indexedDB"]);

const TS_SUPPRESSION_DIRECTIVES = ["@ts-ignore", "@ts-nocheck", "@ts-expect-error"];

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

const KEBAB_SEGMENT_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SPEC_ID_RE = /\b(WSP-\d{3}|INV-[A-Z0-9]+(?:-[A-Z0-9]+)*|P\d+)\b/g;
const ADR_STATUS_RE = /^-\s+\*\*Status:\*\*\s*(Accepted|Proposed|Deprecated|Superseded)\b/m;
const ADR_DATE_RE = /^-\s+\*\*Date:\*\*\s*\d{4}-\d{2}-\d{2}\b/m;
const ADR_TABLE_SEP_RE = /^\|\s*:?-{3,}:?\s*\|/m;
const ADR_LINK_RE = /\((?:\.\.?\/)?(docs\/adr\/D\d+[^)#]*\.md)(?:#[^)]*)?\)/g;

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
    description:
      "Zero ambient host globals in core/ (process, globalThis, fetch, window, document, Date, Math.random, console, timers)",
  },
  {
    id: "ARCH-CORE-05",
    scope: "core/**/*.ts",
    description:
      "Zero type-escape hatches in core/ (@ts-ignore, @ts-nocheck, @ts-expect-error, explicit any)",
  },
  {
    id: "ARCH-CORE-06",
    scope: "core/**/*.ts",
    description:
      "Zero module-level mutable state in core/ (no top-level let/var or mutable new Map/Set)",
  },
  {
    id: "ARCH-BOUNDARY-01",
    scope: "*.ts, *.tsx, core/**/*.ts",
    description:
      "Unidirectional isolation: never import sibling/community plugins or paths escaping repo root",
  },
  {
    id: "ARCH-BOUNDARY-02",
    scope: "contract*.ts(x)",
    description:
      "Pi Roam contract hygiene: never createContext (use namedContext), never import own*/server*, never re-export ./contract.ts from facet contracts",
  },
  {
    id: "ARCH-BOUNDARY-03",
    scope: "*.tsx, test/*.tsx",
    description: "Zero bare Elanor compound namespace tags (always use <Component.Root>)",
  },
  {
    id: "ARCH-BOUNDARY-04",
    scope: "plugin.json, package.json, tsconfig.json",
    description:
      "Pi Roam manifest, zero-dep shell, public contract exports, and tsconfig core/ inclusion invariants",
  },
  {
    id: "ARCH-STATE-01",
    scope: "*.ts, *.tsx, core/**/*.ts",
    description:
      "Persisted UI state uses versioned Pi Roam pageSlot/Things/Store (no raw browser storage; stored pageSlots declare integer version and schema/parse)",
  },
  {
    id: "ARCH-TEST-01",
    scope: "test/*.test.ts(x)",
    description:
      "Every test file declares covers: referencing valid spec IDs defined in spec/README.md",
  },
  {
    id: "ARCH-DOC-01",
    scope: "docs/adr/D*.md",
    description:
      "Every ADR has Status, Date, Decision, Revisit When triggers (D9), and Trade-offs table; Accepted ADRs contain zero unresolved [verify ...] markers",
  },
  {
    id: "ARCH-DOC-02",
    scope: "spec/README.md, ARCHITECTURE.md, docs/adr/",
    description:
      "Spec requirement/invariant/property IDs and ADR cross-references are unique and complete",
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

function stripTsExt(name) {
  if (name.endsWith(".tsx")) return name.slice(0, -4);
  if (name.endsWith(".ts")) return name.slice(0, -3);
  return name;
}

function isContractFile(name) {
  if (!(name.endsWith(".ts") || name.endsWith(".tsx"))) return false;
  const stem = stripTsExt(name);
  return stem === "contract" || stem.startsWith("contract.");
}

function isPrivateOrServerImport(spec) {
  if (!spec.startsWith("./")) return false;
  const firstSegment = spec.slice(2).split("/")[0] ?? "";
  const stem = stripTsExt(firstSegment);
  return (
    stem === "own" ||
    stem.startsWith("own.") ||
    stem === "server" ||
    stem.startsWith("server.")
  );
}

function isRootContractSpecifier(spec) {
  return spec === "./contract" || spec === "./contract.ts" || spec === "./contract.tsx";
}

function isValidNamespacedId(id) {
  const parts = id.split(".");
  return parts.length >= 2 && parts.every((part) => KEBAB_SEGMENT_RE.test(part));
}

function isAdrFileName(name) {
  if (!name.startsWith("D") || !name.endsWith(".md")) return false;
  const dashIdx = name.indexOf("-");
  const digits = dashIdx === -1 ? name.slice(1, -3) : name.slice(1, dashIdx);
  if (digits.length === 0) return false;
  for (let i = 0; i < digits.length; i += 1) {
    const code = digits.charCodeAt(i);
    if (code < 48 || code > 57) return false;
  }
  return true;
}

const NAMED_DECLARATION_KINDS = new Set([
  SyntaxKind.PropertyAccessExpression,
  SyntaxKind.PropertyAssignment,
  SyntaxKind.PropertySignature,
  SyntaxKind.PropertyDeclaration,
  SyntaxKind.MethodDeclaration,
  SyntaxKind.MethodSignature,
  SyntaxKind.GetAccessor,
  SyntaxKind.SetAccessor,
  SyntaxKind.Parameter,
  SyntaxKind.JsxAttribute,
]);

function isStringLike(node) {
  return (
    node !== undefined &&
    (node.kind === SyntaxKind.StringLiteral ||
      node.kind === SyntaxKind.NoSubstitutionTemplateLiteral)
  );
}

function propertyNameText(nameNode) {
  if (!nameNode) return null;
  if (is.isIdentifier(nameNode) || isStringLike(nameNode)) {
    return nameNode.text;
  }
  return null;
}

function isFreeIdentifierRef(node, parent) {
  if (!parent) return true;
  if (NAMED_DECLARATION_KINDS.has(parent.kind) && parent.name === node) return false;
  if (parent.kind === SyntaxKind.QualifiedName && parent.right === node) return false;
  if (parent.kind === SyntaxKind.BindingElement && parent.propertyName === node) return false;
  if (parent.kind === SyntaxKind.ImportSpecifier || parent.kind === SyntaxKind.ExportSpecifier) {
    return false;
  }
  if (parent.kind === SyntaxKind.LabeledStatement && parent.label === node) return false;
  return true;
}

function hasUnresolvedVerifyMarker(prose) {
  const lower = prose.toLowerCase();
  let from = 0;
  while (true) {
    const idx = lower.indexOf("[verify", from);
    if (idx === -1) return false;
    const next = lower[idx + 7];
    if (next === undefined || next === "]" || next === " " || next === "\t" || next === "\n") {
      return true;
    }
    from = idx + 7;
  }
}

function hasTsSuppressionDirective(commentText) {
  const body = commentText.startsWith("//")
    ? commentText.slice(2)
    : commentText.startsWith("/*") && commentText.endsWith("*/")
      ? commentText.slice(2, -2)
      : commentText;
  for (const line of body.split("\n")) {
    let trimmed = line.trimStart();
    while (trimmed.startsWith("*")) {
      trimmed = trimmed.slice(1).trimStart();
    }
    for (const directive of TS_SUPPRESSION_DIRECTIVES) {
      if (trimmed.startsWith(directive)) {
        const next = trimmed[directive.length];
        if (next === undefined || next === " " || next === "\t" || next === ":" || next === "-") {
          return true;
        }
      }
    }
  }
  return false;
}

function extractCoversLines(comments) {
  const lines = [];
  for (const comment of comments) {
    const body = comment.startsWith("//")
      ? comment.slice(2)
      : comment.startsWith("/*") && comment.endsWith("*/")
        ? comment.slice(2, -2)
        : comment;
    for (const rawLine of body.split("\n")) {
      let trimmed = rawLine.trim();
      while (trimmed.startsWith("*")) {
        trimmed = trimmed.slice(1).trim();
      }
      const idx = trimmed.indexOf("covers:");
      if (idx !== -1) {
        const before = idx > 0 ? trimmed[idx - 1] : "";
        if (
          before === "" ||
          before === " " ||
          before === "\t" ||
          before === "(" ||
          before === "["
        ) {
          lines.push(trimmed.slice(idx + "covers:".length).trim());
        }
      }
    }
  }
  return lines;
}

function checkTopLevelMutableState(sf) {
  for (const stmt of sf.statements) {
    if (stmt.kind !== SyntaxKind.VariableStatement) continue;
    const dl = stmt.declarationList;
    if ((dl.flags & NodeFlags.Const) === 0) {
      return {
        reason: "core/ declares module-level mutable variable (let/var)",
        fix: "Keep core/ stateless across calls; pass state explicitly as function arguments instead of module-level variables.",
      };
    }
    for (const decl of dl.declarations) {
      const init = decl.initializer;
      if (
        init &&
        init.kind === SyntaxKind.NewExpression &&
        is.isIdentifier(init.expression) &&
        (init.expression.text === "Map" || init.expression.text === "Set")
      ) {
        const kind = init.expression.text;
        const requiredType = kind === "Map" ? "ReadonlyMap" : "ReadonlySet";
        const declaredType =
          decl.type &&
          decl.type.kind === SyntaxKind.TypeReference &&
          is.isIdentifier(decl.type.typeName)
            ? decl.type.typeName.text
            : null;
        if (declaredType !== requiredType) {
          const name = is.isIdentifier(decl.name) ? decl.name.text : "<anonymous>";
          return {
            reason: `core/ declares module-level mutable ${kind} "${name}" without ${requiredType} annotation`,
            fix: `Annotate read-only lookup collections as ${requiredType}<...> or create mutable collections inside pure functions.`,
          };
        }
      }
    }
  }
  return null;
}

function inspectStoredPageSlot(callNode) {
  const expr = callNode.expression;
  if (expr.kind !== SyntaxKind.PropertyAccessExpression || expr.name.text !== "pageSlot") {
    return null;
  }
  for (const arg of callNode.arguments) {
    if (arg.kind !== SyntaxKind.ObjectLiteralExpression) continue;
    for (const prop of arg.properties) {
      if (
        prop.kind !== SyntaxKind.PropertyAssignment ||
        propertyNameText(prop.name) !== "stored" ||
        prop.initializer.kind !== SyntaxKind.ObjectLiteralExpression
      ) {
        continue;
      }
      let hasVersion = false;
      let hasValidator = false;
      for (const storedProp of prop.initializer.properties) {
        const key = propertyNameText(storedProp.name);
        if (key === "version" && storedProp.kind === SyntaxKind.PropertyAssignment) {
          const val = storedProp.initializer;
          if (val.kind === SyntaxKind.NumericLiteral) {
            const num = Number(val.text);
            if (Number.isInteger(num) && num >= 1) {
              hasVersion = true;
            }
          }
        }
        if (key === "schema" || key === "parse") {
          hasValidator = true;
        }
      }
      if (!hasVersion || !hasValidator) {
        const missing = [
          !hasVersion ? "positive integer `version`" : null,
          !hasValidator ? "`schema` or `parse` validator" : null,
        ]
          .filter(Boolean)
          .join(" and ");
        return missing;
      }
    }
  }
  return null;
}

function analyzeSourceFile(tsApi, filePath, text) {
  const retained = tsApi.createSourceFile(filePath, text);
  const sf = retained.sourceFile;

  const specifiers = [];
  const comments = [];
  const seenCommentPos = new Set();
  const topLevelMutableState = checkTopLevelMutableState(sf);
  const invalidStoredPageSlots = [];
  let hasAsyncOrPromise = false;
  let ambientGlobalHit = null;
  let rawStorageHit = null;
  let hasExplicitAny = false;
  let hasTsSuppression = false;
  let usesCreateContext = false;
  let reExportsContract = false;
  let bareElanorTag = null;

  const collectComments = (ranges) => {
    if (!ranges) return;
    for (const range of ranges) {
      if (!seenCommentPos.has(range.pos)) {
        seenCommentPos.add(range.pos);
        const raw = text.slice(range.pos, range.end);
        comments.push(raw);
        if (!hasTsSuppression && hasTsSuppressionDirective(raw)) {
          hasTsSuppression = true;
        }
      }
    }
  };

  const visit = (node, parent) => {
    if (node.kind !== SyntaxKind.JsxText) {
      collectComments(getLeadingCommentRanges(text, node.pos));
      collectComments(getTrailingCommentRanges(text, node.end));
    }

    if (is.isImportDeclaration(node)) {
      if (isStringLike(node.moduleSpecifier)) {
        const mod = node.moduleSpecifier.text;
        specifiers.push(mod);
        if (
          mod === "react" &&
          node.importClause?.namedBindings &&
          is.isNamedImports(node.importClause.namedBindings)
        ) {
          for (const el of node.importClause.namedBindings.elements) {
            const importedName = el.propertyName ? el.propertyName.text : el.name.text;
            if (importedName === "createContext") {
              usesCreateContext = true;
            }
          }
        }
      }
    } else if (is.isExportDeclaration(node)) {
      if (isStringLike(node.moduleSpecifier)) {
        const mod = node.moduleSpecifier.text;
        specifiers.push(mod);
        if (isRootContractSpecifier(mod)) {
          reExportsContract = true;
        }
      }
    } else if (is.isImportTypeNode(node)) {
      if (is.isLiteralTypeNode(node.argument) && isStringLike(node.argument.literal)) {
        specifiers.push(node.argument.literal.text);
      }
    } else if (is.isCallExpression(node)) {
      const expr = node.expression;
      const firstArg = node.arguments[0];
      if (expr.kind === SyntaxKind.ImportKeyword && isStringLike(firstArg)) {
        specifiers.push(firstArg.text);
      } else if (is.isIdentifier(expr) && expr.text === "require" && isStringLike(firstArg)) {
        specifiers.push(firstArg.text);
      } else if (
        expr.kind === SyntaxKind.PropertyAccessExpression &&
        is.isIdentifier(expr.expression) &&
        expr.expression.text === "require" &&
        expr.name.text === "resolve" &&
        isStringLike(firstArg)
      ) {
        specifiers.push(firstArg.text);
      }

      if (
        (is.isIdentifier(expr) && expr.text === "createContext") ||
        (expr.kind === SyntaxKind.PropertyAccessExpression &&
          is.isIdentifier(expr.expression) &&
          expr.expression.text === "React" &&
          expr.name.text === "createContext")
      ) {
        usesCreateContext = true;
      }

      const missingStored = inspectStoredPageSlot(node);
      if (missingStored !== null) {
        invalidStoredPageSlots.push(missingStored);
      }
    }

    if (node.kind === SyntaxKind.AsyncKeyword || is.isAwaitExpression(node)) {
      hasAsyncOrPromise = true;
    }

    if (node.kind === SyntaxKind.AnyKeyword) {
      hasExplicitAny = true;
    }

    if (is.isIdentifier(node) && isFreeIdentifierRef(node, parent)) {
      if (node.text === "Promise") {
        hasAsyncOrPromise = true;
      }
      if (ambientGlobalHit === null && AMBIENT_HOST_GLOBALS.has(node.text)) {
        ambientGlobalHit = node.text;
      }
      if (rawStorageHit === null && RAW_BROWSER_STORAGE.has(node.text)) {
        rawStorageHit = node.text;
      }
    }

    if (node.kind === SyntaxKind.PropertyAccessExpression) {
      if (
        ambientGlobalHit === null &&
        is.isIdentifier(node.expression) &&
        isFreeIdentifierRef(node.expression, node) &&
        node.expression.text === "Math" &&
        node.name.text === "random"
      ) {
        ambientGlobalHit = "Math.random";
      }
      if (
        rawStorageHit === null &&
        RAW_BROWSER_STORAGE.has(node.name.text) &&
        is.isIdentifier(node.expression) &&
        isFreeIdentifierRef(node.expression, node) &&
        (node.expression.text === "window" ||
          node.expression.text === "globalThis" ||
          node.expression.text === "self")
      ) {
        rawStorageHit = node.name.text;
      }
    }

    if (
      bareElanorTag === null &&
      (is.isJsxOpeningElement(node) || is.isJsxSelfClosingElement(node)) &&
      is.isIdentifier(node.tagName) &&
      BARE_ELANOR_NAMES.has(node.tagName.text)
    ) {
      bareElanorTag = node.tagName.text;
    }

    node.forEachChild((child) => visit(child, node));
  };

  visit(sf, null);
  collectComments(getLeadingCommentRanges(text, sf.endOfFileToken.pos));
  retained.dispose();

  return {
    specifiers,
    comments,
    topLevelMutableState,
    invalidStoredPageSlots,
    hasAsyncOrPromise,
    ambientGlobalHit,
    rawStorageHit,
    hasExplicitAny,
    hasTsSuppression,
    usesCreateContext,
    reExportsContract,
    bareElanorTag,
  };
}

function stripFencedCodeBlocks(markdown) {
  const out = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    const trimmed = line.trimStart();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) {
      out.push(line);
    }
  }
  return out.join("\n");
}

function extractLevel2Sections(markdown) {
  const sections = new Map();
  let currentHeading = null;
  let buffer = [];
  let inFence = false;

  const flush = () => {
    if (currentHeading !== null) {
      sections.set(currentHeading, buffer.join("\n"));
    }
  };

  for (const line of markdown.split("\n")) {
    const trimmed = line.trimStart();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
    }
    if (!inFence && line.startsWith("## ")) {
      flush();
      currentHeading = line.slice(3).trim();
      buffer = [];
    } else if (currentHeading !== null) {
      buffer.push(line);
    }
  }
  flush();
  return sections;
}

function extractSpecIds(text) {
  return [...text.matchAll(SPEC_ID_RE)].map((m) => m[1]);
}

function parseBulletToken(line, prefix) {
  if (!line.startsWith(prefix)) return null;
  const closeIdx = line.indexOf("`**", prefix.length);
  if (closeIdx === -1) return null;
  return line.slice(prefix.length, closeIdx);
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

  for (const line of stripFencedCodeBlocks(text).split("\n")) {
    const topToken = parseBulletToken(line, "- **`");
    if (
      topToken !== null &&
      (topToken.startsWith("WSP-") || topToken.startsWith("INV-")) &&
      extractSpecIds(topToken)[0] === topToken
    ) {
      register(topToken);
      continue;
    }
    const indentedToken = parseBulletToken(line.trimStart(), "- **`");
    if (
      indentedToken !== null &&
      indentedToken.startsWith("P") &&
      extractSpecIds(indentedToken)[0] === indentedToken
    ) {
      register(indentedToken);
    }
  }

  return { text, defined, duplicates, rel: "spec/README.md" };
}

function checkCoreFiles(getAnalysis, rootDir, violations) {
  const coreFiles = walkFiles(join(rootDir, "core"), (p) => p.endsWith(".ts"));
  for (const filePath of coreFiles) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const info = getAnalysis(filePath);

    for (const spec of info.specifiers) {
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

    for (const spec of info.specifiers) {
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

    if (info.hasAsyncOrPromise) {
      violations.push({
        rule: "ARCH-CORE-03",
        file: rel,
        reason: "core/ uses async/await or Promise",
        fix: "Return pure synchronous Result/Outcome values from core/ and run async effects in the shell.",
      });
    }

    if (info.ambientGlobalHit !== null) {
      violations.push({
        rule: "ARCH-CORE-04",
        file: rel,
        reason: `core/ accesses ambient host global "${info.ambientGlobalHit}"`,
        fix: "Pass clock timestamps, IDs, config, and I/O ports explicitly in command or query arguments.",
      });
    }

    if (info.hasTsSuppression || info.hasExplicitAny) {
      violations.push({
        rule: "ARCH-CORE-05",
        file: rel,
        reason: "core/ contains @ts-* suppression or explicit any",
        fix: "Model the invariant with strict discriminated unions or unknown + narrowing instead of type escapes.",
      });
    }

    if (info.topLevelMutableState !== null) {
      violations.push({
        rule: "ARCH-CORE-06",
        file: rel,
        reason: info.topLevelMutableState.reason,
        fix: info.topLevelMutableState.fix,
      });
    }
  }
  return coreFiles.length;
}

function checkBoundaries(getAnalysis, rootDir, violations) {
  const rootCodeFiles = listRootFiles(rootDir, (n) => n.endsWith(".ts") || n.endsWith(".tsx"));
  const coreFiles = walkFiles(join(rootDir, "core"), (p) => p.endsWith(".ts"));
  const allPluginCode = [...rootCodeFiles, ...coreFiles];

  for (const filePath of allPluginCode) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const info = getAnalysis(filePath);

    for (const spec of info.specifiers) {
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
  const contractFiles = rootCodeFiles.filter((p) => isContractFile(basename(p)));
  for (const filePath of contractFiles) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const name = basename(filePath);
    const info = getAnalysis(filePath);

    if (info.usesCreateContext) {
      violations.push({
        rule: "ARCH-BOUNDARY-02",
        file: rel,
        reason: "public contract uses React createContext()",
        fix: "Use Pi Roam's namedContext(name, fallback) from @earendil-works/pi-roam/v1/web so bundled copies share identity.",
      });
    }

    const leaksPrivate = info.specifiers.find((s) => isPrivateOrServerImport(s));
    if (leaksPrivate) {
      violations.push({
        rule: "ARCH-BOUNDARY-02",
        file: rel,
        reason: `public contract imports private/server module "${leaksPrivate}"`,
        fix: "Keep contract*.ts strictly to shared schemas, tokens, and registries; never import own* or server modules.",
      });
    }

    if (name !== "contract.ts" && name !== "contract.tsx" && info.reExportsContract) {
      violations.push({
        rule: "ARCH-BOUNDARY-02",
        file: rel,
        reason: `facet contract ${name} re-exports ./contract.ts`,
        fix: "Import from ./contract.ts internally if needed, but never re-export it from facet contracts (Pi Roam boundary rule).",
      });
    }
  }

  // ARCH-BOUNDARY-03: Bare Elanor compound tags in *.tsx and test/*.tsx (excluding test/fixtures)
  const tsxFiles = [
    ...rootCodeFiles.filter((p) => p.endsWith(".tsx")),
    ...walkFiles(
      join(rootDir, "test"),
      (p) => p.endsWith(".tsx"),
      new Set(["fixtures", "node_modules"]),
    ),
  ];
  for (const filePath of tsxFiles) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const info = getAnalysis(filePath);
    if (info.bareElanorTag !== null) {
      violations.push({
        rule: "ARCH-BOUNDARY-03",
        file: rel,
        reason: `renders bare Elanor compound tag <${info.bareElanorTag}>`,
        fix: `Use the compound root form <${info.bareElanorTag}.Root> to prevent React runtime error #130.`,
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
    if (!isValidNamespacedId(pluginName)) {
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
      const hostHit = depNames.find(
        (d) => HOST_PACKAGES.has(d) || d.startsWith("@earendil-works/elanor-"),
      );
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

function checkStateDiscipline(getAnalysis, rootDir, violations) {
  const rootCodeFiles = listRootFiles(rootDir, (n) => n.endsWith(".ts") || n.endsWith(".tsx"));
  const coreFiles = walkFiles(join(rootDir, "core"), (p) => p.endsWith(".ts"));
  const allPluginCode = [...rootCodeFiles, ...coreFiles];

  for (const filePath of allPluginCode) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const info = getAnalysis(filePath);

    if (info.rawStorageHit !== null) {
      violations.push({
        rule: "ARCH-STATE-01",
        file: rel,
        reason: `uses raw browser storage ("${info.rawStorageHit}") instead of Pi Roam pageSlot/Store`,
        fix: "Persist UI state via plugin.pageSlot(..., { stored: { version: 1, parse | schema } }) or Pi Roam Things/Store (D4).",
      });
    }

    for (const missing of info.invalidStoredPageSlots) {
      violations.push({
        rule: "ARCH-STATE-01",
        file: rel,
        reason: `stored pageSlot is missing ${missing}`,
        fix: "Declare `stored: { version: 1, schema: ... }` or `stored: { version: 1, parse: ... }` on every persisted pageSlot.",
      });
    }
  }
}

function checkTestTraceability(getAnalysis, rootDir, specInfo, violations) {
  const testDir = join(rootDir, "test");
  const testFiles = walkFiles(
    testDir,
    (p) => p.endsWith(".test.ts") || p.endsWith(".test.tsx"),
    new Set(["fixtures", "node_modules"]),
  );

  for (const filePath of testFiles) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const info = getAnalysis(filePath);
    const coversLines = extractCoversLines(info.comments);

    if (coversLines.length === 0) {
      violations.push({
        rule: "ARCH-TEST-01",
        file: rel,
        reason: "test file has no covers: traceability annotation",
        fix: "Add a /** covers: WSP-NNN, INV-..., P... */ annotation referencing real spec/README.md IDs.",
      });
      continue;
    }

    const ids = coversLines.flatMap((line) => extractSpecIds(line));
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
  const adrFiles = walkFiles(adrDir, (p) => isAdrFileName(basename(p)));

  for (const filePath of adrFiles) {
    const rel = relative(rootDir, filePath).split("\\").join("/");
    const text = readFileSync(filePath, "utf8");
    const prose = stripFencedCodeBlocks(text);
    const sections = extractLevel2Sections(text);

    const statusMatch = prose.match(ADR_STATUS_RE);
    if (!statusMatch) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR missing valid `- **Status:** Accepted | Proposed | Deprecated | Superseded` header",
        fix: "Add a `- **Status:** Accepted` or `- **Status:** Proposed` metadata line at the top of the ADR.",
      });
    }

    if (!ADR_DATE_RE.test(prose)) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR missing `- **Date:** YYYY-MM-DD` metadata line",
        fix: "Add an ISO date line `- **Date:** YYYY-MM-DD` to the ADR header.",
      });
    }

    if (!sections.has("Decision")) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR missing `## Decision` section",
        fix: "Add a clear `## Decision` section stating the architectural choice.",
      });
    }

    if (!sections.has("Revisit When")) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR missing `## Revisit When` falsification triggers (D9)",
        fix: "Add a `## Revisit When` section naming concrete conditions that falsify this ADR so future agents fix it instead of working around it.",
      });
    }

    const tradeoffsSection = sections.get("Trade-offs");
    if (tradeoffsSection === undefined) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR missing `## Trade-offs` section",
        fix: "Add a `## Trade-offs` section with a Markdown comparison table against rejected alternatives.",
      });
    } else if (!ADR_TABLE_SEP_RE.test(stripFencedCodeBlocks(tradeoffsSection))) {
      violations.push({
        rule: "ARCH-DOC-01",
        file: rel,
        reason: "ADR `## Trade-offs` section has no Markdown comparison table",
        fix: "Include a Markdown table comparing the chosen approach against rejected alternatives in `## Trade-offs`.",
      });
    }

    if (statusMatch && statusMatch[1] === "Accepted" && hasUnresolvedVerifyMarker(prose)) {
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

    const referenced = new Set();
    for (const line of stripFencedCodeBlocks(specInfo.text).split("\n")) {
      const propToken = parseBulletToken(line.trimStart(), "- **`");
      if (
        propToken !== null &&
        propToken.startsWith("P") &&
        extractSpecIds(propToken)[0] === propToken
      ) {
        const coversIdx = line.indexOf("covers ");
        if (coversIdx !== -1) {
          const closeParen = line.indexOf(")", coversIdx);
          const clause =
            closeParen === -1 ? line.slice(coversIdx) : line.slice(coversIdx, closeParen);
          for (const id of extractSpecIds(clause)) {
            referenced.add(id);
          }
        }
      }

      if (line.startsWith("|")) {
        const cols = line.split("|").map((c) => c.trim());
        // Columns: ["", Slice, Phase, Repo, Goal, Covers, Verification, Status, ""]
        const sliceCell = cols[1] ?? "";
        if (sliceCell.startsWith("**`S") && sliceCell.endsWith("`**")) {
          const coversCol = cols[5] ?? "";
          for (const id of extractSpecIds(coversCol)) {
            referenced.add(id);
          }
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
    const text = stripFencedCodeBlocks(readFileSync(docPath, "utf8"));
    const linkedAdrs = new Set();

    for (const match of text.matchAll(ADR_LINK_RE)) {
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

export function runArchitectureChecks(rootDir, existingApi = null) {
  const tsApi = existingApi ?? new API();
  try {
    const cache = new Map();
    const getAnalysis = (filePath) => {
      let cached = cache.get(filePath);
      if (!cached) {
        cached = analyzeSourceFile(tsApi, filePath, readFileSync(filePath, "utf8"));
        cache.set(filePath, cached);
      }
      return cached;
    };

    const violations = [];
    const coreFileCount = checkCoreFiles(getAnalysis, rootDir, violations);
    checkBoundaries(getAnalysis, rootDir, violations);
    checkStateDiscipline(getAnalysis, rootDir, violations);
    const specInfo = parseSpecDefinitions(rootDir);
    checkTestTraceability(getAnalysis, rootDir, specInfo, violations);
    checkDocsAndAdrs(rootDir, specInfo, violations);
    return { violations, coreFileCount };
  } finally {
    if (existingApi === null) {
      tsApi.close();
    }
  }
}

function verifyFixtures(rootDir) {
  const fixtureRoot = join(rootDir, "test", "fixtures", "architecture");
  let failed = 0;
  const tsApi = new API();

  try {
    // Positive control fixture must produce 0 violations
    const passDir = join(fixtureRoot, "PASS-baseline");
    if (!existsSync(passDir)) {
      process.stderr.write(
        "[FAIL] Missing positive baseline fixture: test/fixtures/architecture/PASS-baseline\n",
      );
      failed += 1;
    } else {
      const { violations } = runArchitectureChecks(passDir, tsApi);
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
        process.stderr.write(
          `[FAIL] Missing negative fixture directory: test/fixtures/architecture/${rule.id}\n`,
        );
        failed += 1;
        continue;
      }
      const { violations } = runArchitectureChecks(dir, tsApi);
      if (!violations.some((v) => v.rule === rule.id)) {
        process.stderr.write(
          `[FAIL] Negative fixture test/fixtures/architecture/${rule.id} did not trigger ${rule.id}\n`,
        );
        failed += 1;
      }
    }
  } finally {
    tsApi.close();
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
const targetRoot =
  rootIdx !== -1 && argv[rootIdx + 1] ? resolve(argv[rootIdx + 1]) : process.cwd();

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
