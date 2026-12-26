# D9: Falsifiable Assumptions — Refactor Cleanly, No Compat Shims

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Treating early ADRs or specs as frozen invites brittle workarounds and backward-compatibility shims.

## Decision

1. **Fix assumptions at the source:** When reality contradicts an ADR or spec, update or delete it and refactor/clean up callers in the same change—never add backward-compatibility shims (git holds history).
2. **Explicit sign-off:** Never set an ADR to `Status: Accepted` without explicit user approval.

## Revisit When

- External third-party consumers require formal API deprecation windows.

## Trade-offs

| Dimension | Fix-at-Source + Clean Refactors (Chosen) | Compat Shims & Frozen ADRs |
| :--- | :--- | :--- |
| Velocity & clarity | Zero dead abstractions; docs match live code | Accumulates shims and stale prose |
| Breaking changes | Immediate cleanup across owned repos | Requires deprecation cycles |
