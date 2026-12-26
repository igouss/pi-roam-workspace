# D10: Code Is the Single Source of Truth

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Docs that restate code, configs, or mechanically enforced checks drift immediately and add noise.

## Decision

Never document anything already expressed in code, configs, `justfile`, CI, or mechanical checks. Reserve docs strictly for product intent, unimplemented slice designs, cross-repo boundaries, and human decisions—and delete design prose once it lands in code or a checker.

## Revisit When

- External contributors need generated API docs—generate them from source rather than hand-maintaining Markdown.

## Trade-offs

| Dimension | Non-Code Intent Only (Chosen) | Prose Mirroring Code & Checks |
| :--- | :--- | :--- |
| Drift & noise | Near zero | High; docs go stale on every edit |
| Agent signal | Agents read code and fail-fast checkers directly | Agents waste context on duplicate rules |
