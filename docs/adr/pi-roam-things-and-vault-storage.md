# Pi Roam `Things`, `Store`, and `Secrets` for Pi-Native State

- **Status:** Accepted
- **Date:** 2026-12-26
- **Context:** Pi Roam owns SQLite storage, RBAC (`Places`/`Roles`/`Ticks`), encrypted backups, schema-fingerprinted migrations, and secret isolation (`Secrets`), while standalone out-of-process services manage their own runtime lifecycle.

## Decision

Store Pi-native plugin entities, metadata, and credentials in Pi Roam's `Things`, Chord `Store`, and `Secrets` vault (never plaintext secrets or sidecar SQLite inside a Pi Roam plugin). Standalone out-of-process services own their own local state and receive credentials via host secret management (e.g. systemd `LoadCredential` / `sops-nix`).

## Revisit When

- A Pi-native plugin requires relational queries or blob storage that Chord `Store` / `Things` cannot express cleanly—split that capability into a standalone service instead.

## Trade-offs

| Dimension | Pi Roam Storage for Plugins + Service-Owned State for Daemons (Chosen) | Plugin-Owned Sidecar SQLite |
| :--- | :--- | :--- |
| RBAC, Places & secret isolation | Automatic for Pi-native things and `Secrets` | Must reimplement auth, sharing, and secret encryption |
| Standalone service independence | Out-of-process daemons stay decoupled from Pi Roam internals | Tightly coupled to Pi Roam process |
