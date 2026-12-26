# D4: Pi Roam `Things`, `Store`, and `Secrets` for Pi-Native State

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Pi Roam owns SQLite storage, RBAC (`Places`/`Roles`/`Ticks`), encrypted backups, schema-fingerprinted migrations (`table`/`evolveTable`), and secret isolation (`pi.secrets`), while standalone polyglot services run out-of-process.

## Decision

Store all Pi-native entities, sandbox metadata, and credentials in Pi Roam's `Things`, Chord `Store`, and `Secrets` vault (never plaintext secrets or sidecar SQLite inside a Pi Roam plugin). Standalone polyglot services (`pi-wayland-guid`, future Journal/CI) may own their own local state and receive credentials via systemd `LoadCredential` / `sops-nix`.

## Revisit When

- A Pi-native plugin requires relational queries or blob storage that Chord `Store` / `Things` cannot express cleanly—split it into a standalone service instead.

## Trade-offs

| Dimension | Pi Roam Storage for Plugins + Service-Owned State for Daemons (Chosen) | Plugin-Owned Sidecar SQLite |
| :--- | :--- | :--- |
| RBAC, Places & secret isolation | Automatic for Pi-native things and `pi.secrets` | Must reimplement auth, sharing, and secret encryption |
| Polyglot service independence | Standalone daemons stay decoupled from Pi Roam internals | Tightly coupled to Pi Roam process |
