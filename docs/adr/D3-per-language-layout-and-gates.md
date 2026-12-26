# D3: Per-Language Repo Layout

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Workspace components span TypeScript Pi Roam adapters, Rust host daemons, and this spec hub—each with its own native toolchain.

## Decision

Let each repo use its language's native layout and tooling (flat TS Pi Roam adapters, Cargo workspaces for Rust daemons, zero-dep Markdown hub here) instead of forcing one layout across languages.

## Revisit When

- Multi-package TS workspaces become the native default across Pi Roam plugins.

## Trade-offs

| Dimension | Per-Language Native Layout (Chosen) | Forced Single Layout Across Languages |
| :--- | :--- | :--- |
| Friction with native tools | Zero | Custom wrappers and staging scripts |
| Cross-repo consistency | Idiomatic per language | Uniform folders, awkward tooling |
