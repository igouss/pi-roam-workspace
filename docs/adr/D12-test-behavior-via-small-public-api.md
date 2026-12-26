# D12: Small Public APIs — Test Behavior Only

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Heavy unit tests coupled to private helpers slow refactors and push agents to preserve dead internals.

## Decision

1. **Minimal public surface:** Export only the smallest boundary callers need; keep internals private so refactors stay free.
2. **Few behavior-only tests:** Test only observable outputs, rejections, and effects through public APIs—favor a handful of story/invariant tests plus one wiring smoke test over per-function unit tests.

## Revisit When

- A subtle algorithmic kernel (codec, parser, scheduler) needs tighter coverage—give it a small dedicated module with its own narrow public API and test that boundary.

## Trade-offs

| Dimension | Small Public API + Few Behavior Tests (Chosen) | Heavy Internal Unit Tests |
| :--- | :--- | :--- |
| Refactor speed | High—internals change without breaking tests | Low—brittle mocks break on refactors |
| Signal | Failures indicate real broken behavior | Noisy false failures |
