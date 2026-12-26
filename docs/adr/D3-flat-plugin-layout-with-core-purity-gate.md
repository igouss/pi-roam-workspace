# D3: Flat Pi Roam Plugin Layout with Mechanical `core/` Purity Gate

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** `igouss/architecture` Tier 1 TypeScript projects use multi-package `pnpm` workspaces (`packages/{domain,ports,app,entry}`) with `"arch": { "role" }` and `tests/`. Meanwhile, `devbox-nix/modules/pi-plugins/framework.nix` hard-enforces Pi Roam's flat plugin structure (`plugin.json`, `tsconfig.json` extending `@earendil-works/pi-roam/tsconfig.plugin.json`, root `*.ts`/`*.tsx`, and `test/*.test.tsx`) at Nix evaluation time.

## Decision

Adopt Pi Roam's required root layout (`*.ts`, `*.tsx`, `test/*.test.ts(x)`) and isolate all pure domain/Decider logic inside `core/*.ts`. Enforce F1.1 and F2.9 mechanically via `scripts/check-core-purity.mjs` (plus negative fixtures under `test/fixtures/purity/`) wired into `just check` and `npm run check`.

## Trade-offs

| Dimension | Flat Layout + `core/` Purity Gate (Chosen) | Multi-Package `pnpm` Monorepo |
| :--- | :--- | :--- |
| `framework.nix` & `pi-roam plugin check` compatibility | Passes out of the box with zero Nix hacks | Fails `framework.nix` eval invariants |
| Pure-core enforcement (F1.1 / F2.9) | Mechanically checked on `core/*.ts` in milliseconds | Enforced by package-level `package.json` dependency graph |
| Contributor / agent onboarding | Matches every other `igouss/pi-roam-*` repo | Requires custom build/staging step before Pi Roam can load it |
