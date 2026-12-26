# D4: Use Pi Roam `Things`, Chord `Store`, and `Secrets` Vault as Storage Adapters

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Standalone services in `igouss/architecture` own a single SQLite database unit of work. Inside Pi Roam, the server owns SQLite storage, RBAC (`Places`/`Roles`/`Ticks`), encrypted backups, schema-fingerprinted migrations (`table` / `evolveTable`), and encrypted secret isolation (`pi.secrets`).

## Decision

Persist all workspace entities, sandbox metadata, and credentials exclusively through Pi Roam's `Things`, Chord `Store`, and `Secrets` vault, accessed behind narrow driven port interfaces instantiated in `server.ts`. Never create an unmanaged sidecar SQLite file or store plaintext secrets outside the vault.

## Revisit When

- A workspace capability requires high-throughput relational queries, full-text indexing, or binary blob storage that Chord `Store` / Pi Roam `Things` cannot express without awkward workarounds.
- A component needs to operate standalone outside a running Pi Roam server.

## Trade-offs

| Dimension | Pi Roam `Things` / `Store` / `Secrets` (Chosen) | Plugin-Owned SQLite |
| :--- | :--- | :--- |
| RBAC, Places inheritance, and Share invites | Automatic across all workspace things | Must reimplement authorization and sharing |
| Backup & schema migration safety | Fingerprinted `evolveTable` + Pi Roam backup integration | Separate backup path; risk of drift |
| Secret isolation from browser & workers | Enforced by `pi.secrets` vault | Must build custom encryption & key management |
| Portability outside Pi Roam | Coupled to Pi Roam host (mitigated by pure `core/` + ports) | Standalone outside Pi Roam |
