# Native Coding Rail Sections & Live Plugin Demonstration via `pi__things__workspace__open`

- **Status:** Proposed
- **Date:** 2026-12-30
- **Context:** When developing or iterating on Pi Roam plugins inside an active session, describing UI changes only in text forces people to manually hunt through Global Settings or navigation menus to inspect the result. Meanwhile, custom sidebar routing fragments navigation between the Coding app and session panes.

## Decision

Unify navigation and interactive demonstration around Pi Roam's native Thing views and extension points (`adr:builtin-pi-roam-shell`):

1. **Primary views live on `thingPage(..., { views })` (`area: "main"`):** Register each plugin's main interactive view on its Thing kind rather than inventing custom URL routes or modal wrappers.
2. **Integrate into the Coding app via `CodingRailSections`:** Plugins that surface ongoing workspace work (such as pull requests or automations) contribute a lightweight collapsible section to `CodingRailSections`, holding reactive state through `useThings` / `useThing`, storing per-device UI state in `usePageSlot`, and opening views with `useLinks().open({ kind: "thing", workspace, thing })`.
3. **Demonstrate plugin surfaces live with `pi__things__workspace__open`:** After applying changes that add or update a user-facing Thing or view, agents should demonstrate the live UI directly beside the conversation by calling `pi__things__workspace__open({ thing })` in Code Mode, leaving a durable **Open** card in the transcript.

## Revisit When

- A workflow genuinely requires a dedicated full-screen Pi Roam App (`appView`) rather than a Thing view inside the Coding app.
- Pi Roam changes the `CodingRailSections` registry or `pi__things__workspace__open` contract.

## Trade-offs

| Dimension | Thing Views + `CodingRailSections` + `open` (Chosen) | Custom App / Custom Routes | Text-Only Status Updates |
| :--- | :--- | :--- | :--- |
| Desktop & phone parity | Inherited automatically from Pi Roam's pane layout | Must maintain separate chrome/routing | No interactive inspection |
| Agent-to-human handoff | One tool call opens the live view beside chat | Manual navigation required | Manual navigation required |
| UI footprint | Minimal Elanor + native rail styling | Higher layout maintenance | None |
