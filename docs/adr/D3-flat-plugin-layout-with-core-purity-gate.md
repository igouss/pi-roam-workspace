# D3: Flat Pi Roam Plugin Layout with Mechanical Architecture Fitness Gates

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** `igouss/architecture` Tier 1 TypeScript projects use multi-package `pnpm` workspaces (`packages/{domain,ports,app,entry}`) with `"arch": { "role" }` and `tests/`. Meanwhile, `devbox-nix/modules/pi-plugins/framework.nix` hard-enforces Pi Roam's flat plugin structure (`plugin.json`, `tsconfig.json` extending `@earendil-works/pi-roam/tsconfig.plugin.json`, root `*.ts`/`*.tsx`, and `test/*.test.tsx`) at Nix evaluation time. Previously, `framework.nix`'s `collectSourceFiles` only scanned root `*.ts`/`*.tsx` and `test/*.ts(x)`, leaving `core/*.ts` unchecked for type-escape hatches, and `extraRm` did not prune `scripts/` or `spec/`.

## Decision

Adopt Pi Roam's flat root layout (`plugin.ts`, `contract.ts`, `contract.web.ts`, `own.ts`, `server.ts`, `web.tsx`, `test/*.test.ts(x)`) and isolate all pure synchronous domain/Decider logic inside `core/*.ts` with zero external imports (not even `import type` from `@earendil-works/*` or bare Node builtins). Enforce core purity, Pi Roam contract boundaries, Elanor compound tags, test traceability, and ADR governance mechanically via `scripts/check-architecture.mjs` (backed by negative fixtures under `test/fixtures/architecture/`) wired into `just check`, `lefthook.yml`, and CI. Ensure `tsconfig.json` includes `["*.ts", "*.tsx", "core/*.ts"]`, and update `devbox-nix/modules/pi-plugins/framework.nix` in `S3`/`S7` so `collectSourceFiles` recurses into `core/` and `extraRm` prunes `scripts`, `spec`, `justfile`, `AGENTS.md`, and `ARCHITECTURE.md`.

## Revisit When

- `framework.nix` or Pi Roam natively adopts multi-package workspaces (Chord Layout E) across `igouss/pi-roam-*` repos with zero eval-time friction.
- Regex-based purity checks in `scripts/check-architecture.mjs` produce false positives or miss real leaks, signaling a move to TypeScript Compiler API AST checks.

## Trade-offs

| Dimension | Flat Layout + `core/` + Fitness Suite (Chosen) | Multi-Package `pnpm` Monorepo | Flat Layout Without `core/` Isolation |
| :--- | :--- | :--- | :--- |
| `framework.nix` & `pi-roam plugin check` compatibility | Passes natively once `framework.nix` scans `core/` and prunes `scripts/`/`spec/` | Fails `framework.nix` eval invariants; requires staging scripts | Passes out of the box |
| Pure-core & boundary enforcement | Mechanically checked in milliseconds across `core/`, `contract*.ts`, `*.tsx`, `test/`, and `docs/adr/` | Enforced by package-level `package.json` dependency graph | Relies on code review only; domain logic drifts into host facets |
| Existing sibling repo consistency (`pi-roam-gondolin`) | New Deciders live under `core/` with `tsconfig.json` including `core/*.ts`; existing root pure modules migrate opportunistically without blocking `S1` | Forces full repo restructure | Matches legacy flat layout |
