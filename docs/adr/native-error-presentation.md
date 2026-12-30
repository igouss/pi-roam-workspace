# Native Pi Roam Error & Attention Presentation

- **Status:** Proposed
- **Date:** 2026-12-30
- **Context:** First-party plugins surface both interactive errors (form validation, sync/API failures) and asynchronous background errors (webhook failures, crashed sessions, missing credentials or default models). Inventing custom toast popups, modal alerts, or bespoke red banners fragments UX and loses Pi Roam's localization, accessibility, and list-level visibility.

## Decision

Present every user-facing error and status transition exclusively through Pi Roam's native error and attention primitives (`adr:builtin-pi-roam-shell`):

1. **Interactive action errors (`useAction` + `ErrorLine` + localized `invalid`):**
   - Server methods reject invalid inputs or state with `invalid("args", "<plugin>: ...", { message: messages.message("...") })` (or `forbidden(...)`), never leaking secrets.
   - Pages run each independent control through its own `useAction(...)` and render `<ErrorLine text={action.error} />` directly beside the control.
2. **Background & async failures (`setRowFacts` + `thingPage` `status`):**
   - Background jobs publish row attention (`"working" | "failed" | "none"`) through `setRowFacts(things, Kind, { row, attention, touchedAt }, root)`.
   - Things with background state register a `status` component on `thingPage(self, Kind, { status: { component, read } })` so failures remain visible under the Thing's title even when nobody had its view open.
3. **Errors requiring explicit human intervention (Inbox):**
   - Failures that require owner action (such as approving a permission, choosing a missing model, or supplying a missing credential) use registered `RequestType`s (`serveRequestTypes` / `raiseAsServer`) to surface in Pi Roam's native Inbox.
4. **Access & missing targets (`NotAvailable`):**
   - Unauthorized or deleted targets render `<NotAvailable />` without leaking Thing metadata.
5. **Unexpected faults (`reportError`):**
   - Unawaited background exceptions call `reportError("<plugin>: ...", error, ctx)` so they appear centrally on Pi Roam's Plugins page for owners.

## Revisit When

- Pi Roam adds a first-class global notification or toast primitive in `@earendil-works/pi-roam/v1/web`.

## Trade-offs

| Dimension | Native Pi Roam Error & Attention Primitives (Chosen) | Custom Toasts / Modals per Plugin | Silent Logging Only |
| :--- | :--- | :--- | :--- |
| UX & theme consistency | Inherits Elanor tokens, i18n, and desktop/phone layout | Visual drift and focus/z-index collisions | Failures go unnoticed |
| Async visibility | Persists via `attention` + `status` face + Inbox | Ephemeral toasts vanish if tab is closed | Requires log inspection |
| Security | Typed refusals + `NotAvailable` prevent leaks | Easy to leak raw error stacks | Safe but opaque |
