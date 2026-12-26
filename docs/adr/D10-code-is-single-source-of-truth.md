# D10: Code Is the Single Source of Truth — Do Not Document What Code Already Expresses

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Prose documentation that restates commands, git hooks, lint rules, file layouts, TypeScript interfaces, or completed implementation details drifts from reality the moment code changes, creates noise in the normal development cycle, and forces humans and AI coding agents to reconcile duplicate descriptions against the actual repository.

## Decision

Treat executable code, configs, manifests, `justfile`, CI workflows, and mechanical fitness scripts as the **single source of truth** for everything they express:

1. **Never document what can be derived from code:** Omit CLI command catalogs, hook setup internals, linter rule lists, file inventories, completed implementation recaps, and concrete type definitions from Markdown docs once they exist in code or config.
2. **Keep docs strictly to what is not in code:** Reserve `AGENTS.md`, `ARCHITECTURE.md`, `spec/*.md`, and `docs/adr/` for product intent, unimplemented slice designs, cross-repo boundaries, external reference locations, trade-offs, and human process decisions.
3. **Prune design prose as slices land:** When a planned interface, invariant, or integration lands in code (e.g., `S0` contracts, `S3` core modules, `S7` Nix wiring), delete its redundant prose mirror from docs rather than maintaining two copies.

## Revisit When

- External contributors or third-party plugin authors need generated public API reference docs—in which case generate them directly from TypeScript source (`contract.ts` / `contract.web.ts`) rather than hand-maintaining Markdown copies.
- A non-obvious operational constraint cannot be inferred from code or mechanical checks and repeatedly trips up contributors—capture only the irreducible "why," never a mirror of the code.

## Trade-offs

| Dimension | Code as Single Source of Truth (Chosen) | Comprehensive Prose Mirroring Code | Zero Documentation |
| :--- | :--- | :--- | :--- |
| Drift & maintenance cost | Near zero; changing code or scripts never requires editing prose recaps | High; docs silently go stale and mislead humans and agents | Zero, but intent is lost |
| Signal-to-noise during development | High; docs carry only intent, boundaries, and decisions not visible in code | Low; normal development cycle gets buried in hook/tooling/rule repetition | No onboarding for intent or cross-repo architecture |
| Onboarding new slices & agents | Agents inspect live code directly and rely on docs only for non-code constraints | Agents trust stale prose over real code | Agents guess architectural intent and product scope |
