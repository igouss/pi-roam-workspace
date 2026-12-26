# D11: Avoid Regular Expressions — Use the Right Parser or Tool for the Job

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Regular expressions are frequently reached for as a shortcut for parsing source code, stripping comments, validating URLs/paths, matching filenames, or slicing structured documents. Because source languages, JSX, URLs, and Markdown are not regular languages, regex shortcuts silently produce false positives (e.g. matching TypeScript generics like `Array<Menu>` as JSX tags or `obj.window` as a host global), false negatives (missing valid syntax variants), broken encoding boundaries, and maintenance drag—even when proper compilers, AST APIs, linters, or simple string primitives are already in the repository.

## Decision

Treat regular expressions as a **last resort**, never the default tool. Match the tool to the actual grammar of the input:

1. **Use real parsers for structured languages:** Analyze TypeScript, JavaScript, JSX, and comments with TypeScript's AST/scanner APIs (`typescript/sync`, `typescript/ast`, `typescript/ast/scanner`), never regex comment-strippers or source-text scraping. Parse JSON, URLs, percent-encoding, and paths with standard primitives (`JSON.parse`, `URL`, `encodeURIComponent`/`decodeURIComponent`, `node:path`).
2. **Use existing compilers and linters instead of regex checks:** Rely on `tsc` and Biome (`biome.json`) for type, lint, and syntax invariants rather than duplicating them with fragile text patterns.
3. **Use plain string operations for simple checks:** Prefer `startsWith`, `endsWith`, `includes`, `split`, `replaceAll`, and explicit character-code bounds over trivial regexes (`/^\t/`, `/\r?\n/`, filename prefix/extension checks).
4. **Restrict regexes to flat, genuinely regular lexical tokens:** A regex is acceptable only when validating or extracting a flat, non-nested, fixed token grammar (such as kebab-case slugs, ISO dates, or fixed requirement IDs). Every permitted regex must be anchored or bounded, guaranteed linear-time (no catastrophic backtracking), and defined once as a named constant rather than copy-pasted.

## Revisit When

- Markdown/spec/ADR governance outgrows simple section-aware scanning and narrow token patterns—replace the remaining document patterns with a real Markdown AST parser rather than adding more regexes.
- A genuine performance hotspot or constrained pre-install bootstrap script cannot invoke a parser and can be proven to operate on a strictly regular grammar—document the grammar boundary and back it with adversarial positive/negative tests.

## Trade-offs

| Dimension | Right Tool / Parser First (Chosen) | Regex-First Scraping & Validation | Absolute Zero-Regex Ban |
| :--- | :--- | :--- | :--- |
| Correctness on structured input | ASTs and native parsers understand strings, comments, generics, scoping, and escaping accurately | Chronic false positives/negatives whenever syntax varies or strings resemble code | Correct for structured input, but forces verbose manual loops for trivial lexical tokens |
| Readability & maintainability | Intent is explicit (`startsWith`, `isJsxOpeningElement`, `decodeURIComponent`) and resists silent drift | Dense, duplicated escape soup that breaks silently on benign edits | Overly verbose for simple flat grammars like kebab-case slugs or `YYYY-MM-DD` |
| Tooling & runtime cost | Reuses TypeScript, Biome, and JS stdlib already present in the repo | Zero extra imports, but high hidden debugging and false-positive tax | Zero extra imports; slightly more boilerplate for flat token validation |
