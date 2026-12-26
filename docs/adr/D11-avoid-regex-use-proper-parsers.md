# D11: Avoid Regular Expressions — Use Proper Parsers and Primitives

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Regex shortcuts on source code, URLs, JSON, or structured docs cause false positives, false negatives, and maintenance drag even when real parsers and string primitives are available.

## Decision

Treat regular expressions as a **last resort**—match the tool to the input grammar:
1. **Structured languages & formats:** Use real AST/CST parsers (Tree-sitter, TypeScript AST) and standard parsers (`JSON.parse`, `URL`, `toml`, path APIs), never regex scraping.
2. **Compiler & linter invariants:** Rely on native compilers and linters instead of duplicating checks with text patterns.
3. **Simple string checks:** Use plain string primitives (`startsWith`, `endsWith`, `includes`, `split`, character bounds).
4. **Flat regular tokens only:** Permit a bounded, linear-time regex only for flat, non-nested lexical tokens where a loop adds no clarity.

## Revisit When

- Document governance outgrows section-aware scanning—switch to a Markdown AST parser instead of adding regexes.
- A constrained bootstrap environment cannot invoke a parser on a strictly regular grammar—back it with positive/negative tests.

## Trade-offs

| Dimension | Parser / Primitive First (Chosen) | Regex-First Scraping | Absolute Zero-Regex Ban |
| :--- | :--- | :--- | :--- |
| Accuracy on structured input | Understands strings, comments, syntax | Chronic false positives/negatives | Accurate, more boilerplate on flat tokens |
| Maintainability | Explicit intent; resists drift | Fragile escape soup | Verbose for trivial flat tokens |
| Tooling cost | Reuses existing parsers/stdlib | Hidden debugging tax | Zero extra deps |
